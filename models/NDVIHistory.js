const mongoose = require('mongoose');

const NDVIHistorySchema = new mongoose.Schema({
    farmId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Farm', 
        required: true, 
        unique: true // 1:1 mapping with Farm for fast lookups
    },
    weeklyNDVI: [{
        weekStart: { type: Date, required: true },
        averageNDVI: { type: Number, required: true },
        dataPointsCount: { type: Number, default: 0 },
        isFallback: { type: Boolean, default: false } // Indicates if data was carried over due to clouds
    }],
    overallAverage: { type: Number, default: 0 },
    trend: { 
        type: String, 
        enum: ['increasing', 'decreasing', 'stable', 'insufficient_data'], 
        default: 'insufficient_data' 
    },
    lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('NDVIHistory', NDVIHistorySchema);
