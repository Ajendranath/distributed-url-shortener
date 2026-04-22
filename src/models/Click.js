const mongoose = require("mongoose");

const clickSchema = new mongoose.Schema(
  {
    shortId: { type: String, required: true, index: true },
    timestamp: { type: Date, default: Date.now, index: true },
    ip: String,
    userAgent: String,
    referrer: String,
    country: String,
  },
  { versionKey: false }
);

// TTL: keep raw click events for 90 days; rely on aggregations beyond that
clickSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });
clickSchema.index({ shortId: 1, timestamp: -1 });

module.exports = mongoose.model("Click", clickSchema);
