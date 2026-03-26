const express = require('express');
const { processAudioCommand } = require('../controllers/voice');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect); // Voice APIs cost money (Bhashini). Block unauthorized actors.

router.post('/input', processAudioCommand);

module.exports = router;
