// Small per-process limiter for this single-instance hackathon build.
// Use Redis or a gateway-level limiter before deploying multiple server instances.
export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 10, message = "Too many requests. Please try again later." } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (buckets.size > 5000) {
      for (const [ip, item] of buckets) if (item.resetAt <= now) buckets.delete(ip);
    }
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - bucket.count)));
    res.setHeader("RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > max) return res.status(429).json({ success: false, message });
    next();
  };
}
