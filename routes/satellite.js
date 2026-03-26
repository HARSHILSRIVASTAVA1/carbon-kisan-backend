const express = require('express');
const { 
    requestProcessing, 
    getLatestNDVI, 
    getNDVITrends 
} = require('../controllers/satellite');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Geospatial telemetry requires explicit authorization
router.use(protect);

router.post('/process/:farmId', requestProcessing);
router.get('/ndvi/:farmId', getLatestNDVI);
router.get('/trends/:farmId', getNDVITrends);

module.exports = router;
