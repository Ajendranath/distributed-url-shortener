const analytics = require("../services/analyticsService");

async function stats(req, res, next) {
  try {
    const data = await analytics.getStats(req.params.shortId);
    if (!data) return res.status(404).json({ error: "Not found" });
    res.json(data);
  } catch (err) { next(err); }
}

async function recent(req, res, next) {
  try {
    const items = await analytics.getRecentClicks(req.params.shortId, parseInt(req.query.limit || "50", 10));
    res.json({ items });
  } catch (err) { next(err); }
}

module.exports = { stats, recent };
