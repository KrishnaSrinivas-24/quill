const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError, notFound } = require('../utils/AppError');

const SALT_ROUNDS = 10;

function signToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

async function register({ name, email, password }) {
  if (await User.exists({ email })) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  try {
    const user = await User.create({ name, email, passwordHash });
    return { token: signToken(user.id), user: user.toPublic() };
  } catch (err) {
    // Two concurrent registrations can both pass the exists() check; the unique index is the real guard.
    if (err.code === 11000) throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    throw err;
  }
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same error for unknown email and wrong password so the API does not reveal which accounts exist.
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  return { token: signToken(user.id), user: user.toPublic() };
}

async function getUser(id) {
  const user = await User.findById(id);
  if (!user) throw notFound('User');
  return user.toPublic();
}

module.exports = { register, login, getUser };
