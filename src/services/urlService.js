const Url = require("../models/Url");
const redis = require("../config/redis");
const config = require("../config");
const { generate } = require("../utils/shortid");

const cacheKey = (id) => `url:${id}`;

async function createShortUrl({ longUrl, userId = null, customAlias = null, ttlDays = null }) {
  let shortId = customAlias || generate();

  if (customAlias) {
    const exists = await Url.exists({ shortId: customAlias });
    if (exists) throw Object.assign(new Error("Alias taken"), { status: 409 });
  } else {
    // Retry on the rare collision
    for (let i = 0; i < 3; i++) {
      const exists = await Url.exists({ shortId });
      if (!exists) break;
      shortId = generate();
    }
  }

  const expiresAt = ttlDays ? new Date(Date.now() + ttlDays * 86400000) : null;
  const doc = await Url.create({ shortId, longUrl, userId, expiresAt });

  // Warm cache
  await redis.set(cacheKey(shortId), longUrl, "EX", config.cacheTtl);

  return doc;
}

async function resolveShortUrl(shortId) {
  // 1. Cache
  const cached = await redis.get(cacheKey(shortId));
  if (cached) return cached;

  // 2. DB
  const doc = await Url.findOne({ shortId }).lean();
  if (!doc) {
    // Negative cache to absorb scanner traffic
    await redis.set(cacheKey(shortId), "__404__", "EX", 60);
    return null;
  }
  if (doc.expiresAt && doc.expiresAt < new Date()) return null;

  await redis.set(cacheKey(shortId), doc.longUrl, "EX", config.cacheTtl);
  return doc.longUrl;
}

async function listForUser(userId, { limit = 50, skip = 0 } = {}) {
  return Url.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(Math.min(limit, 200))
    .lean();
}

module.exports = { createShortUrl, resolveShortUrl, listForUser };
