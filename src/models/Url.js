const mongoose = require("mongoose");

const urlSchema = new mongoose.Schema(
  {
    shortId: { type: String, required: true, unique: true, index: true },
    longUrl: { type: String, required: true },
    userId: { type: String, index: true, default: null },
    clickCount: { type: Number, default: 0 },
    expiresAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
    createdAt: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);

// Compound index for user dashboards
urlSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Url", urlSchema);
