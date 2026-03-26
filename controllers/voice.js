const VoiceIntegrationService = require('../services/VoiceIntegrationService');
const ErrorResponse = require('../utils/errorResponse');

// @desc    Process Voice or Text interaction from regional App
// @route   POST /api/v1/voice/input
// @access  Private
exports.processAudioCommand = async (req, res, next) => {
    try {
        const { audio, text } = req.body;
        const farmId = req.user._id; // Bound via Protect middleware. Assuming 1 User = 1 Farm temporarily for demo semantics

        if (!audio && !text) {
            return next(new ErrorResponse('You must supply either base64 Audio or a Text payload.', 400));
        }

        const aiResponse = await VoiceIntegrationService.handleQuery(farmId, { audio, text });
        
        res.status(200).json({
            success: true,
            data: aiResponse
        });
    } catch (err) {
        next(err);
    }
};
