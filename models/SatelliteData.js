const mongoose = require('mongoose');

const SatelliteDataSchema = new mongoose.Schema({
    farmId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'Farm', 
        required: true, 
        index: true // Highly queried by farm
    },
    date: { 
        type: Date, 
        required: true, 
        default: Date.now 
    },
    rawBands: {
        nir: { type: Number }, // Near-Infrared
        red: { type: Number }  // Red
    },
    ndvi: { 
        type: Number 
    },
    cloudCoverage: { 
        type: Number, 
        required: true 
    },
    source: { 
        type: String, 
        enum: ['Sentinel-2', 'Landsat-8', 'Simulated'], 
        default: 'Simulated' 
    },
    status: { 
        type: String, 
        enum: ['valid', 'cloud_obscured', 'missing_data'], 
        default: 'valid' 
    }
}, { timestamps: true });

// Compound index for efficient time-series range queries per farm
SatelliteDataSchema.index({ farmId: 1, date: -1 });

module.exports = mongoose.model('SatelliteData', SatelliteDataSchema);
