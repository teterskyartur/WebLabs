'use strict';

// Сервис аутентификации: регистрация, вход, обновление и отзыв токенов (JWT + bcrypt).

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const config = require('../config');
const { ValidationError, ConflictError } = require('./userService');

const BCRYPT_ROUNDS = 10;

// Хранилище активных refresh-токенов и отозванных access-токенов (in-memory).
const refreshStore = new Map(); // refreshToken -> { userId, email, role }
const revokedAccess = new Set(); // отозванные access-токены

function log(tag, message) {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const ts = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  console.log(`[${ts}] [${tag}] ${message}`);
}

async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function signAccessToken(payload) {
  return jwt.sign(payload, config.JWT_SECRET, { expiresIn: config.ACCESS_TTL, algorithm: 'HS256' });
}

function signRefreshToken(payload) {
  return jwt.sign(payload, config.JWT_REFRESH_SECRET, { expiresIn: config.REFRESH_TTL, algorithm: 'HS256' });
}

function verifyRefreshToken(token) {
  return jwt.verify(token, config.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
}

function issueTokens(user) {
  const payload = { userId: String(user._id), email: user.email, role: user.role || 'user' };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  refreshStore.set(refreshToken, payload);
  return { accessToken, refreshToken, expiresIn: config.ACCESS_TTL_SEC };
}

async function register({ name, email, password, group_name, role }) {
  const existing = await User.findByEmail(email);
  if (existing) throw new ConflictError('Email already exists');

  log('AUTH', `Регистрация: ${email}`);
  const passwordHash = await hashPassword(password);
  const created = await User.create({ name, email, group_name, password: passwordHash, role: role || 'user' });

  const tokens = issueTokens(created);
  return {
    data: { userId: String(created._id), email: created.email, role: created.role },
    ...tokens,
  };
}

async function login({ email, password }) {
  const user = await User.findByEmail(email);
  if (!user || !user.password) {
    log('AUTH', `Неудачная попытка входа: ${email} (пользователь не найден)`);
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }
  const ok = await verifyPassword(password, user.password);
  if (!ok) {
    log('AUTH', `Неудачная попытка входа: ${email} (неверный пароль)`);
    const err = new Error('Invalid credentials');
    err.status = 401;
    throw err;
  }

  log('AUTH', `Успешный вход: ${email}`);
  const tokens = issueTokens(user);
  return { data: { userId: String(user._id), email: user.email, role: user.role }, ...tokens };
}

async function refresh(refreshToken) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (err) {
    const e = new Error('Invalid refresh token');
    e.status = 401;
    if (err.name === 'TokenExpiredError') {
      e.code = 'token_expired';
      e.message = 'Refresh token истёк, выполните вход заново';
    }
    throw e;
  }
  if (!refreshStore.has(refreshToken)) {
    const e = new Error('Refresh token отозван');
    e.status = 401;
    throw e;
  }
  // Ротация refresh-токена.
  refreshStore.delete(refreshToken);
  const accessToken = signAccessToken({ userId: payload.userId, email: payload.email, role: payload.role });
  const newRefreshToken = signRefreshToken({ userId: payload.userId, email: payload.email, role: payload.role });
  refreshStore.set(newRefreshToken, { userId: payload.userId, email: payload.email, role: payload.role });
  return { accessToken, refreshToken: newRefreshToken, expiresIn: config.ACCESS_TTL_SEC };
}

function revokeRefresh(refreshToken) {
  refreshStore.delete(refreshToken);
}

function revokeAccess(accessToken) {
  if (accessToken) revokedAccess.add(accessToken);
}

function isAccessRevoked(accessToken) {
  return revokedAccess.has(accessToken);
}

module.exports = {
  register,
  login,
  refresh,
  revokeRefresh,
  revokeAccess,
  isAccessRevoked,
  hashPassword,
  verifyPassword,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  issueTokens,
  ValidationError,
};
