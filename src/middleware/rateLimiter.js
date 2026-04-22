/**
 * Token Bucket rate limiter backed by Redis.
 * Atomic via Lua: refill based on elapsed time, then attempt to consume 1 token.
 *
 * Key: rl:{identifier}  ->  hash { tokens, ts }
 */
const redis = require("../config/redis");
const config = require("../config");

const LUA = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refill = tonumber(ARGV[2])     -- tokens per second
local now = tonumber(ARGV[3])         -- ms epoch
local cost = tonumber(ARGV[4])

local data = redis.call("HMGET", key, "tokens", "ts")
local tokens = tonumber(data[1])
local ts = tonumber(data[2])

if tokens == nil then
  tokens = capacity
  ts = now
end

local delta = math.max(0, now - ts) / 1000.0
tokens = math.min(capacity, tokens + delta * refill)

local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end

redis.call("HMSET", key, "tokens", tokens, "ts", now)
redis.call("PEXPIRE", key, math.ceil(capacity / refill * 1000) * 2)

return { allowed, tokens }
`;

function makeRateLimiter({
  capacity = config.rateLimit.capacity,
  refillPerSecond = config.rateLimit.refillPerSecond,
  keyFn = (req) => `rl:${req.ip}`,
} = {}) {
  return async function rateLimiter(req, res, next) {
    try {
      const key = keyFn(req);
      const [allowed, remaining] = await redis.eval(
        LUA,
        1,
        key,
        capacity,
        refillPerSecond,
        Date.now(),
        1
      );
      res.setHeader("X-RateLimit-Limit", capacity);
      res.setHeader("X-RateLimit-Remaining", Math.floor(remaining));
      if (allowed === 1) return next();
      res.setHeader("Retry-After", Math.ceil(1 / refillPerSecond));
      return res.status(429).json({ error: "Too Many Requests" });
    } catch (err) {
      // Fail-open to keep redirect path resilient; log upstream
      req.log?.error({ err }, "rate limiter error");
      return next();
    }
  };
}

module.exports = makeRateLimiter;
