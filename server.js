const dotenv = require('dotenv');
dotenv.config();

const app = require('./app');
const connectDB = require('./config/db');
const redisClient = require('./config/redis');

// Initialize background background processor daemons natively
require('./workers/satelliteWorker');
require('./workers/carbonWorker');

let server;

/**
 * Universal Bootstrap Engine 
 * Synchronizes external infrastructure readiness before untethering HTTP ports.
 */
const startServer = async () => {
    try {
        // Halt HTTP spinup until Database establishes quorum
        await connectDB();
        
        const PORT = process.env.PORT;
        if (!PORT) throw new Error('[Security] PORT binding missing in environment variables.');
        server = app.listen(PORT, () => {
            console.log(`[Lifecycle] System engaged on Port ${PORT} [${process.env.NODE_ENV}]`);
        });

        // ALB 502 Bad Gateway Prevention.
        // Node HTTP Server naturally closes idle sockets after 5 seconds.
        // AWS ALB keeps idle connections open for 60 seconds. If Node closes while ALB is routing, it crashes throwing 502.
        // Solution: Node MUST outlast the upstream proxy timeout.
        server.keepAliveTimeout = 65000; 
        server.headersTimeout = 66000;

    } catch (err) {
        console.error('[Lifecycle] Fatal Initialization Failure:', err);
        process.exit(1);
    }
};

startServer();

// --- Immutable Teardown Sequence (Zero Downtime Deployments) ---

const initiateGracefulHalt = async (signal) => {
    console.log(`\n[Teardown] Intercepted OS Signal [${signal}]. Commencing safe drain...`);
    
    // 1. Immediately sever ingress from load balancer
    if (server) {
        server.close(() => console.log('[Lifecycle] Ingress HTTP sockets neutralized.'));
    }

    try {
        // 2. Safely synchronize and drain database operations instead of snapping mid-write
        const mongoose = require('mongoose');
        if (mongoose.connection.readyState === 1 || mongoose.connection.readyState === 2) {
            await mongoose.connection.close(false);
            console.log('[MongoDB] Mongoose sockets retired cleanly.');
        }

        // 3. Eject Cache
        if (redisClient.status === 'ready') {
            await redisClient.quit();
            console.log('[Redis] Memory buffers flushed and socket severed.');
        }

        console.log('[Lifecycle] Teardown validated. Releasing main thread.');
        process.exit(0);

    } catch (err) {
        console.error(`[Lifecycle] Trapped fatal fault during teardown: ${err.message}`);
        process.exit(1);
    }
};

// 1. Intercept silent unhandled asynchronous errors
process.on('unhandledRejection', (reason, promise) => {
    console.error(`[UnhandledRejection] Promise chain snapped: ${reason}`);
    // Async faults can corrupt memory state without failing immediately
    initiateGracefulHalt('UNHANDLED_REJECTION');
});

// 2. Intercept violent synchronous parsing errors
process.on('uncaughtException', (err) => {
    console.error(`[UncaughtException] Core engine violation: ${err.stack}`);
    // Synchronous memory corruption. Bypassing graceful teardown due to corrupted v8 heap.
    process.exit(1); 
});

// 3. Intercept Kubernetes/Docker Orchestration Pod Evictions
process.on('SIGTERM', () => initiateGracefulHalt('SIGTERM'));

// 4. Intercept Local Developer Console Terminations (Ctrl+C)
process.on('SIGINT', () => initiateGracefulHalt('SIGINT'));
