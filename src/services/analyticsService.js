const Click = require("../models/Click");
const Url = require("../models/Url");
const redis = require("../config/redis");

const STATS_TTL = 30; // seconds

async function getStats(shortId) {
  const key = `stats:${shortId}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const url = await Url.findOne({ shortId }).lean();
  if (!url) return null;

  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const [last24h, byCountry] = await Promise.all([
    Click.countDocuments({ shortId, timestamp: { $gte: since } }),
    Click.aggregate([
      { $match: { shortId, timestamp: { $gte: since } } },
      { $group: { _id: "$country", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const result = {
    shortId,
    longUrl: url.longUrl,
    totalClicks: url.clickCount,
    last24h,
    topCountries: byCountry.map((b) => ({ country: b._id || "unknown", count: b.count })),
  };
  await redis.set(key, JSON.stringify(result), "EX", STATS_TTL);
  return result;
}

async function getRecentClicks(shortId, limit = 50) {
  return Click.find({ shortId }).sort({ timestamp: -1 }).limit(Math.min(limit, 200)).lean();
}

module.exports = { getStats, getRecentClicks };
