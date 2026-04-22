const http = require("http");
const app = require("./app");
const config = require("./config");
const logger = require("./utils/logger");
const connectMongo = require("./config/mongo");
const producer = require("./kafka/producer");
const ws = require("./websocket/wsServer");

async function main() {
  await connectMongo();
  await producer.connect();

  const server = http.createServer(app);
  ws.attach(server);

  server.listen(config.port, () => {
    logger.info(`API listening on :${config.port} (${config.env})`);
  });

  const shutdown = async (sig) => {
    logger.info({ sig }, "shutting down");
    server.close(() => process.exit(0));
    await producer.disconnect().catch(() => {});
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  logger.error({ err }, "fatal startup error");
  process.exit(1);
});
