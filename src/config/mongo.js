const mongoose = require("mongoose");
const config = require("./index");
const logger = require("../utils/logger");

async function connectMongo() {
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongoUri, {
    maxPoolSize: 50,
    serverSelectionTimeoutMS: 5000,
  });
  logger.info("MongoDB connected");
}

module.exports = connectMongo;
