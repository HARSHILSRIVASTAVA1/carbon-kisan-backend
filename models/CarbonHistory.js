const mongoose = require('mongoose');

/**
 * Historical sequence tracker for Carbon generation.
 * Visualizes the lifetime trajectory of Sequestration for plotting line-charts on the Frontend.
 */
const CarbonHistorySchema = new mongoose.Schema({
    farmId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Farm', 
        required: true, 
        unique: true 
    },
    history: [{
        date: { type: Date, default: Date.now },
        soc: { type: Number },
        carbonCredits: { type: Number },
        trend: { type: String },
        confidence: { type: String }
    }]
});

module.exports = mongoose.model('CarbonHistory', CarbonHistorySchema);
