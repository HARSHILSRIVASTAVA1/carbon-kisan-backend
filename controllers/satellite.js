const ErrorResponse = require('../utils/errorResponse');
const NDVIHistory = require('../models/NDVIHistory');
const SatelliteData = require('../models/SatelliteData');
const Farm = require('../models/Farm');
const queues = require('../config/queue');

// @desc    Trigger Background NDVI Processing Task
// @route   POST /api/v1/satellite/process/:farmId
// @access  Private
exports.requestProcessing = async (req, res, next) => {
    try {
        const farmId = req.params.farmId;

        const farm = await Farm.findById(farmId).lean();
        if (!farm) {
             return next(new ErrorResponse('Farm boundary not found.', 404));
        }

        // Add to BullMQ for asynchronous queue handling
        // Immediate HTTP response prevents bottlenecking
        await queues.satelliteQueue.add('fetch-ndvi', { farmId: farm._id });

        res.status(202).json({
            success: true,
            message: 'Satellite telemetry task queued successfully. Check history endpoint shortly.'
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Retrieve Latest NDVI calculations
// @route   GET /api/v1/satellite/ndvi/:farmId
// @access  Private
exports.getLatestNDVI = async (req, res, next) => {
    try {
        // Find last 7 days of raw captures, excluding completely cloud_obscured noise
        const data = await SatelliteData.find({
            farmId: req.params.farmId,
            status: 'valid' // Only valid captures
        })
        .sort({ date: -1 })
        .limit(5); // Last 5 valid captures

        if (!data || data.length === 0) {
            return next(new ErrorResponse('No valid telemetry found. Clouds may be obstructing view.', 404));
        }

        res.status(200).json({
            success: true,
            count: data.length,
            data
        });
    } catch (err) {
        next(err);
    }
};

// @desc    Retrieve Global Aggregated NDVI Trends
// @route   GET /api/v1/satellite/trends/:farmId
// @access  Private
exports.getNDVITrends = async (req, res, next) => {
    try {
        const history = await NDVIHistory.findOne({ farmId: req.params.farmId });

        if (!history) {
            return next(new ErrorResponse('Insufficient data to establish historical agronomic trends.', 404));
        }

        res.status(200).json({
            success: true,
            data: {
                overallAverage: history.overallAverage,
                seasonTrend: history.trend,
                historyNodes: history.weeklyNDVI
            }
        });
    } catch (err) {
        next(err);
    }
};
