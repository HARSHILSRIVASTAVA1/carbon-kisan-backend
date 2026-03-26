const mongoose = require('mongoose');

const connectDB = async () => {
    // Connection options for Production Scale
    const options = {
        maxPoolSize: 100, // Handle high concurrency without socket exhaustion
        minPoolSize: 10,  // Keep sockets warm for sudden spikes
        serverSelectionTimeoutMS: 5000, // Fail fast if DB is unreachable
        socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
        family: 4, // Force IPv4 to prevent DNS resolution latency
    };

    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("FATAL: MONGODB_URI is not defined in environment variables.");

    let retries = 5;
    while (retries) {
        try {
            const conn = await mongoose.connect(uri, options);
            console.log(`[MongoDB] Primary connection established: ${conn.connection.host}`);
            
            // Wire up event listeners for topology changes
            mongoose.connection.on('disconnected', () => {
                console.warn('[MongoDB] Connection lost. Mongoose will attempt auto-reconnect...');
            });
            mongoose.connection.on('reconnected', () => {
                console.log('[MongoDB] Connection re-established.');
            });
            return conn;
        } catch (error) {
            console.error(`[MongoDB] Initial connection failed. Reason: ${error.message}`);
            retries -= 1;
            if (retries === 0) {
                console.error('[MongoDB] Exhausted all retry attempts. Exiting process.');
                process.exit(1);
            }
            console.log(`[MongoDB] Retrying in 5 seconds... (${retries} attempts left)`);
            await new Promise(res => setTimeout(res, 5000));
        }
    }
};

module.exports = connectDB;
