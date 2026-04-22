const Joi = require("joi");
const urlService = require("../services/urlService");
const config = require("../config");
const { publishClick } = require("../kafka/producer");

const createSchema = Joi.object({
  longUrl: Joi.string().uri({ scheme: ["http", "https"] }).max(2048).required(),
  customAlias: Joi.string().alphanum().min(3).max(20).optional(),
  ttlDays: Joi.number().integer().min(1).max(3650).optional(),
});

async function shorten(req, res, next) {
  try {
    const { error, value } = createSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.message });
    const doc = await urlService.createShortUrl({
      ...value,
      userId: req.user?.sub || null,
    });
    res.status(201).json({
      shortId: doc.shortId,
      shortUrl: `${config.baseUrl}/${doc.shortId}`,
      longUrl: doc.longUrl,
      expiresAt: doc.expiresAt,
    });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    next(err);
  }
}

async function redirect(req, res, next) {
  try {
    const { shortId } = req.params;
    const longUrl = await urlService.resolveShortUrl(shortId);
    if (!longUrl || longUrl === "__404__") return res.status(404).send("Not found");

    // Publish click event asynchronously — DO NOT await
    publishClick({
      shortId,
      timestamp: new Date().toISOString(),
      ip: req.ip,
      userAgent: req.get("user-agent") || "",
      referrer: req.get("referer") || "",
      country: req.get("cf-ipcountry") || req.get("x-country") || null,
    });

    res.setHeader("Cache-Control", "private, max-age=0, no-cache");
    return res.redirect(302, longUrl);
  } catch (err) {
    next(err);
  }
}

async function listMine(req, res, next) {
  try {
    const items = await urlService.listForUser(req.user.sub, {
      limit: parseInt(req.query.limit || "50", 10),
      skip: parseInt(req.query.skip || "0", 10),
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
}

module.exports = { shorten, redirect, listMine };
