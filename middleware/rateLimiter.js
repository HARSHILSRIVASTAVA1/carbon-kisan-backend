const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis').default;
const redisClient = require('../config/redis');

// Fail-Open Resilient Distributed Configuration
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: process.env.NODE_ENV === 'test' ? 0 : 200, 
    standardHeaders: true,
    legacyHeaders: false,
    
    // CRITICAL DEGRADATION MECHANISM
    // If Redis crashes, rate limiting is skipped (PassOnStoreError = true)
    // 100% unavailability is catastrophically worse than an unmetered API for brief intervals.
    passOnStoreError: true,
    
    store: new RedisStore({
        // Binds strictly to the isolated offline-fail-fast ioredis socket instance
        sendCommand: (...args) => redisClient.call(...args),
    }),
    message: { success: false, error: 'Network Volumetric Quota Exceeded.' }
});

const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: process.env.NODE_ENV === 'test' ? 0 : 15,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    store: new RedisStore({
        sendCommand: (...args) => redisClient.call(...args),
    }),
    message: { success: false, error: 'Excessive Authorization Failures. Origin Blocked.' }
});

module.exports = { apiLimiter, authLimiter };
