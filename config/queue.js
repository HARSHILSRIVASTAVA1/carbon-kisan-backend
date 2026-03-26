const { Queue } = require('bullmq');
const redisClient = require('./redis');

// Unified Memory Guard limits. Prevents BullMQ jobs from bloating RAM uncontrollably
// Retains clean DB clusters by rigidly evicting resolved tasks.
const defaultJobOptions = {
    attempts: 3,          // Inherent fault-tolerance
    backoff: { 
        type: 'exponential', 
        delay: 2000 
    },
    removeOnComplete: true, // Delete immediately off Redis Heap
    removeOnFail: { count: 20 } // Retain 20 dead-letters for Engineering root-cause analysis
};

// Queue Definitions utilizing shared non-blocking publisher sockets 
exports.satelliteQueue = new Queue('satellite-data-processing', { 
    connection: redisClient,
    defaultJobOptions
});

// Phase 3 Carbon Pipeline Queue
exports.carbonQueue = new Queue('carbon-estimation-queue', {
    connection: redisClient,
    defaultJobOptions
});
