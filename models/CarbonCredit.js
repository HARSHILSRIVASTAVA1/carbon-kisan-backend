const mongoose = require('mongoose');

/**
 * Singleton state model reflecting the absolute latest computed Carbon profile for a Farm.
 * Designed purely for fast retrieval on dashboards without computing time-series loops.
 */
const CarbonCreditSchema = new mongoose.Schema({
    farmId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Farm', 
        required: true, 
        unique: true // 1:1 mapping ensures fast O(1) lookups
    },
    soc: { 
        type: Number, 
        required: true 
    }, // Soil Organic Carbon absolute value (tons/ha)
    carbonCredits: { 
        type: Number, 
        required: true 
    }, // Generated offset (Tons of CO2e) above baseline
    confidence: { 
        type: String, 
        enum: ['low', 'medium', 'high'], 
        default: 'low' 
    },
    trend: { 
        type: String, 
        enum: ['increasing', 'decreasing', 'stable', 'insufficient_data'], 
        default: 'insufficient_data' 
    },
    status: { 
        type: String, 
        enum: ['estimated', 'improving', 'declining'], 
        default: 'estimated' 
    },
    explanation: { 
        type: String 
    }, // Human-readable NLP logic explainer
    timestamp: { 
        type: Date, 
        default: Date.now 
    }
});

module.exports = mongoose.model('CarbonCredit', CarbonCreditSchema);
