const { Router } = require('express');
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/authController');
const { asyncHandler } = require('../utils/asyncHandler');
const { validate } = require('../middleware/validate');
const { requireAuth } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../validators/auth');
const { AppError } = require('../utils/AppError');

// Slow down password guessing. Disabled in tests so suites can register many users.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skip: () => process.env.NODE_ENV === 'test',
  handler: (req, res, next) => next(new AppError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
});

const router = Router();
router.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(controller.register));
router.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(controller.login));
router.get('/me', requireAuth, asyncHandler(controller.me));

module.exports = router;
