const { Kafka, Partitioners, CompressionTypes } = require("kafkajs");
const config = require("../config");
const logger = require("../utils/logger");

const kafka = new Kafka({
  clientId: config.kafka.clientId,
  brokers: config.kafka.brokers,
  retry: { retries: 8, initialRetryTime: 100 },
});

const producer = kafka.producer({
  allowAutoTopicCreation: true,
  createPartitioner: Partitioners.DefaultPartitioner,
  idempotent: true,
  maxInFlightRequests: 5,
});

let connected = false;
async function connect() {
  if (connected) return;
  await producer.connect();
  connected = true;
  logger.info("Kafka producer connected");
}

/**
 * Fire-and-forget click event. We do NOT await on hot redirect path —
 * batch send via kafkajs internal buffering for throughput.
 */
async function publishClick(event) {
  try {
    await producer.send({
      topic: config.kafka.topics.clicks,
      compression: CompressionTypes.GZIP,
      messages: [
        {
          // Partition by shortId so analytics for one URL stay ordered
          key: event.shortId,
          value: JSON.stringify(event),
        },
      ],
    });
  } catch (err) {
    logger.error({ err }, "kafka publish failed");
  }
}

async function disconnect() {
  if (connected) await producer.disconnect();
}

module.exports = { connect, publishClick, disconnect, kafka };
