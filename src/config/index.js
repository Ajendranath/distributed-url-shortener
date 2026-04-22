require("dotenv").config();

module.exports = {
  port: parseInt(process.env.PORT || "3000", 10),
  env: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/urlshortener",
  redis: {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT || "6379", 10),
  },
  kafka: {
    clientId: process.env.KAFKA_CLIENT_ID || "url-shortener",
    brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
    topics: {
      clicks: process.env.KAFKA_TOPIC_CLICKS || "url-clicks",
    },
  },
  jwtSecret: process.env.JWT_SECRET || "dev-secret",
  baseUrl: process.env.BASE_URL || "http://localhost:3000",
  rateLimit: {
    capacity: parseInt(process.env.RATE_LIMIT_CAPACITY || "100", 10),
    refillPerSecond: parseInt(process.env.RATE_LIMIT_REFILL_RATE || "10", 10),
  },
  cacheTtl: parseInt(process.env.CACHE_TTL_SECONDS || "3600", 10),
};
