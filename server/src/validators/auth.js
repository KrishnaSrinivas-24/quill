const { z } = require('zod');

const email = z.string().trim().toLowerCase().email('Must be a valid email').max(254);

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128),
});

module.exports = { registerSchema, loginSchema };
