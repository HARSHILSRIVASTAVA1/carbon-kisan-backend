const express = require('express');
const { getFarmerDashboard } = require('../controllers/dashboard');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // Secure perimeter

router.get('/:farmId', getFarmerDashboard);

module.exports = router;
