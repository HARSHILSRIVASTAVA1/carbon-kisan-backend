const DashboardService = require('../services/DashboardService');
const ErrorResponse = require('../utils/errorResponse');

// @desc    Retrieve the unified intelligence payload for Farm
// @route   GET /api/v1/dashboard/:farmId
// @access  Private
exports.getFarmerDashboard = async (req, res, next) => {
    try {
        const payload = await DashboardService.getUnifiedDashboard(req.params.farmId);
        
        res.status(200).json({
            success: true,
            data: payload
        });
    } catch (err) {
        next(err);
    }
};
