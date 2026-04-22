const express = require("express");
const helmet = require("helmet");
const compression = require("compression");
const pinoHttp = require("pino-http");
const logger = require("./utils/logger");
const routes = require("./routes");

const app = express();
app.set("trust proxy", true);
app.disable("x-powered-by");
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "10kb" }));
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/health" } }));
app.use(routes);

// 404
app.use((_req, res) => res.status(404).json({ error: "Not found" }));

// Error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  req.log?.error({ err }, "unhandled error");
  res.status(500).json({ error: "Internal error" });
});

module.exports = app;
