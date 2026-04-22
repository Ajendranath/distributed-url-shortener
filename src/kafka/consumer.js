/**
 * Standalone consumer process. Reads `url-clicks`, persists raw events,
 * increments aggregate counters, and broadcasts to WebSocket subscribers
 * via Redis pub/sub (so any API node with WS connections can fan out).
 */
const { Kafka } = require("kafkajs");
const config = require("../config");
const logger = require("../utils/logger");
const connectMongo = require("../config/mongo");
const redis = require("../config/redis");
const Click = require("../models/Click");
const Url = require("../models/Url");

const kafka = new Kafka({
  clientId: `${config.kafka.clientId}-consumer`,
  brokers: config.kafka.brokers,
});

const consumer = kafka.consumer({
  groupId: "analytics-workers",
  sessionTimeout: 30000,
  heartbeatInterval: 3000,
});

async function run() {
  await connectMongo();
  await consumer.connect();
  await consumer.subscribe({ topic: config.kafka.topics.clicks, fromBeginning: false });
  logger.info("Analytics consumer ready");

  await consumer.run({
    eachBatchAutoResolve: true,
    eachBatch: async ({ batch, resolveOffset, heartbeat }) => {
      const docs = [];
      const counts = new Map(); // shortId -> count

      for (const msg of batch.messages) {
        try {
          const evt = JSON.parse(msg.value.toString());
          docs.push({
            shortId: evt.shortId,
            timestamp: new Date(evt.timestamp),
            ip: evt.ip,
            userAgent: evt.userAgent,
            referrer: evt.referrer,
            country: evt.country,
          });
          counts.set(evt.shortId, (counts.get(evt.shortId) || 0) + 1);
          resolveOffset(msg.offset);
        } catch (err) {
          logger.error({ err }, "bad message");
        }
      }

      if (docs.length) {
        await Click.insertMany(docs, { ordered: false }).catch((err) =>
          logger.error({ err }, "click insert failed")
        );

        // Bulk increment click counters
        const ops = [...counts.entries()].map(([shortId, n]) => ({
          updateOne: { filter: { shortId }, update: { $inc: { clickCount: n } } },
        }));
        if (ops.length) await Url.bulkWrite(ops, { ordered: false });

        // Fan out to dashboards via Redis pub/sub
        const pipeline = redis.pipeline();
        for (const [shortId, n] of counts) {
          pipeline.publish(
            `analytics:${shortId}`,
            JSON.stringify({ shortId, delta: n, ts: Date.now() })
          );
          // Invalidate cached aggregate
          pipeline.del(`stats:${shortId}`);
        }
        await pipeline.exec();
      }

      await heartbeat();
    },
  });
}

run().catch((err) => {
  logger.error({ err }, "consumer crashed");
  process.exit(1);
});

process.on("SIGTERM", async () => {
  await consumer.disconnect();
  process.exit(0);
});
