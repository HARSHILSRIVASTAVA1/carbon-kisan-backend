const { Worker } = require('bullmq');
const redisClient = require('../config/redis');
const CarbonEstimationService = require('../services/CarbonEstimationService');

let carbonWorker;

try {
    // Math Workers utilize dedicated blocking sockets to protect the primary Web Server traffic
    const workerRedisConnection = redisClient.duplicate();

    carbonWorker = new Worker('carbon-estimation-queue', async (job) => {
        const { farmId } = job.data;
        
        console.log(`[Worker] Engaging Scientific Carbon Compute Instance for Farm ID: ${farmId}`);

        // Offload orchestrator logic out of main node loop
        const result = await CarbonEstimationService.estimate(farmId);
        
        return {
            success: true,
            status: result.status,
            creditsGenerated: result.carbonCredits
        };

    }, { 
        connection: workerRedisConnection,
        concurrency: 3 // Math intensive constraint. Maximum 3 parallel evaluations.
    });

    carbonWorker.on('completed', (job, result) => {
        console.log(`[Worker] Assessed Farm ${job.data.farmId} -> Calculated Issued Credits: ${result.creditsGenerated} (Matrix: ${result.status})`);
    });

    carbonWorker.on('failed', (job, err) => {
        console.error(`[Worker] CALCULATION FAULT - Job ${job.id} aborted: ${err.message}`);
    });

    console.log('[Worker] Carbon Estimation Computational Pipeline active.');

} catch (err) {
    console.error(`[Worker] Engine initialization rejected: ${err.message}`);
}

module.exports = carbonWorker;
