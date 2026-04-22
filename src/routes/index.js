const express = require("express");
const makeRateLimiter = require("../middleware/rateLimiter");
const { requireAuth, optionalAuth } = require("../middleware/auth");
const url = require("../controllers/urlController");
const analytics = require("../controllers/analyticsController");
const auth = require("../controllers/authController");

const router = express.Router();

// Stricter limit on writes (per-IP)
const writeLimiter = makeRateLimiter({ capacity: 30, refillPerSecond: 1 });
// Generous limit on redirects (per-IP)
const readLimiter = makeRateLimiter({ capacity: 200, refillPerSecond: 50 });

router.post("/auth/register", writeLimiter, auth.register);
router.post("/auth/login", writeLimiter, auth.login);

router.post("/api/shorten", writeLimiter, optionalAuth, url.shorten);
router.get("/api/urls", requireAuth, url.listMine);

router.get("/api/analytics/:shortId", readLimiter, analytics.stats);
router.get("/api/analytics/:shortId/clicks", readLimiter, requireAuth, analytics.recent);

router.get("/health", (_req, res) => res.json({ ok: true }));

// Redirect — last so it doesn't shadow /api/*
router.get("/:shortId", readLimiter, url.redirect);

module.exports = router;
