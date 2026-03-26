const mongoose = require('mongoose');

const FarmSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.ObjectId,
        ref: 'User',
        required: true
    },
    name: {
        type: String,
        required: [true, 'Please provide a name for the farm']
    },
    size: {
        type: Number, // In acres or hectares
        required: [true, 'Please specify the size of the farm']
    },
    cropType: {
        type: String,
        required: [true, 'Please specify the crop type']
    },
    location: {
        // GeoJSON Point for simple location, or Polygon for boundaries
        type: {
            type: String,
            enum: ['Point', 'Polygon'],
            default: 'Point'
        },
        coordinates: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        }
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

FarmSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Farm', FarmSchema);
