const CarbonCredit = require('../models/CarbonCredit');
const CarbonHistory = require('../models/CarbonHistory');
const queues = require('../config/queue');
const ErrorResponse = require('../utils/errorResponse');

// @desc    Retrieve the computed Phase 3 Carbon Estimate Model
// @route   GET /api/v1/carbon/estimate/:farmId
// @access  Private
exports.getEstimate = async (req, res, next) => {
    try {
        const credit = await CarbonCredit.findOne({ farmId: req.params.farmId }).lean();
        if (!credit) {
            return next(new ErrorResponse('Carbon matrix missing. Ensure Satellite pass occurred initially.', 404));
        }
        res.status(200).json({ success: true, data: credit });
    } catch (err) { next(err); }
};

// @desc    Retrieve Historical Trajectories of generated offset volumes
// @route   GET /api/v1/carbon/history/:farmId
// @access  Private
exports.getHistory = async (req, res, next) => {
    try {
        const historyNode = await CarbonHistory.findOne({ farmId: req.params.farmId }).lean();
        if (!historyNode || historyNode.history.length === 0) {
            return next(new ErrorResponse('Historical generation sequence untraced.', 404));
        }
        res.status(200).json({ success: true, data: historyNode.history });
    } catch(err) { next(err); }
};

// @desc    Trigger explicit parallel-thread mathematical SOC computation
// @route   POST /api/v1/carbon/recalculate/:farmId
// @access  Private
exports.recalculate = async (req, res, next) => {
    try {
        // Shards process directly to Redis backend asynchronously preventing front-end blockage
        await queues.carbonQueue.add('recalculate-matrix', { farmId: req.params.farmId });
        res.status(202).json({ success: true, message: 'Carbon recalculation queued into compute cluster safely.' });
    } catch(err) { next(err); }
};
