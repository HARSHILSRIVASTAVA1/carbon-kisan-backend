const { Worker } = require('bullmq');
const redisClient = require('../config/redis');
const SatelliteDataService = require('../services/SatelliteDataService');

/**
 * BullMQ Worker processing the highly expensive NDVI engine offline asynchronously.
 * Offloading geospatial calculations ensures the Express HTTP threads never block.
 */
let satelliteWorker;

try {
    // Workers require a strictly dedicated Redis connection because they execute
    // blocking commands (BRPOPLPUSH) which would freeze non-background app traffic
    const workerRedisConnection = redisClient.duplicate();

    satelliteWorker = new Worker('satellite-data-processing', async (job) => {
        const { farmId } = job.data;
        
        console.log(`[Worker] Engaging Spatial Processing for Farm ID: ${farmId}`);

        // Offload orchestrator logic
        const snapshot = await SatelliteDataService.processFarmNDVI(farmId);
        
        return {
            success: true,
            status: snapshot.status,
            calculatedNDVI: snapshot.ndvi
        };

    }, { 
        connection: workerRedisConnection,
        concurrency: 5 // Process max 5 satellite boundaries in parallel per Node
    });

    satelliteWorker.on('completed', (job, result) => {
        console.log(`[Worker] Farm ${job.data.farmId} resolved NDVI: ${result.calculatedNDVI} (Status: ${result.status})`);
    });

    satelliteWorker.on('failed', (job, err) => {
        console.error(`[Worker] CRITICAL FAULT - Job ${job.id} failed: ${err.message}`);
    });

    console.log('[Worker] Satellite Background Processing engaged.');

} catch (err) {
    console.error(`[Worker] Initialization failed: ${err.message}`);
}

module.exports = satelliteWorker;
