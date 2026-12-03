import {rateLimit} from 'express-rate-limit';

const createRateLimiter = (limit: number, skipSuccessfulRequests = false) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({error: 'Too many requests'}),
  });

export const createApiRateLimiter = () => createRateLimiter(100);
export const loginRateLimiter = createRateLimiter(10, true);
