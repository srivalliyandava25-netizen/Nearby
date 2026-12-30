// Simple in-memory IP rate limiter (zero extra dependencies)
export function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now - record.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      return next();
    }

    if (record.count >= max) {
      return res.status(429).json({
        error: message || "Too many requests. Please try again later.",
      });
    }

    record.count += 1;
    next();
  };
}
