const express = require('express');
const { 
    getEstimate, 
    getHistory, 
    recalculate 
} = require('../controllers/carbon');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // Ensure secure boundary context

router.get('/estimate/:farmId', getEstimate);
router.get('/history/:farmId', getHistory);
router.post('/recalculate/:farmId', recalculate);

module.exports = router;
