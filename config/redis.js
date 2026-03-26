const Redis = require('ioredis');

const initRedis = () => {
    const options = {
        host: process.env.REDIS_HOST,
        port: process.env.REDIS_PORT,
        password: process.env.REDIS_PASSWORD || null,
        
        // Critical for scale: Do not queue commands in memory if Redis is down.
        // Failing fast prevents catastrophic Node.js OOM (Out of Memory) crashes.
        enableOfflineQueue: false,
        
        // Timeout for commands
        commandTimeout: 2000, 

        retryStrategy(times) {
            // Exponential backoff capped at 3 seconds
            const delay = Math.min(times * 200, 3000);
            return delay;
        },
        maxRetriesPerRequest: 2,
    };

    const client = new Redis(options);

    client.on('connect', () => console.log('[Redis] Socket connected.'));
    client.on('ready', () => console.log('[Redis] Client ready to accept commands.'));
    client.on('error', (err) => console.error(`[Redis] Error: ${err.message}`));
    client.on('close', () => console.warn('[Redis] Connection closed.'));
    client.on('reconnecting', () => console.log('[Redis] Reconnecting...'));

    return client;
};

const redisClient = initRedis();

module.exports = redisClient;
