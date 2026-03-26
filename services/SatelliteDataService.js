// services/SatelliteDataService.js
const SatelliteData = require('../models/SatelliteData');
const NDVIHistory = require('../models/NDVIHistory');
const Farm = require('../models/Farm');

class SatelliteDataService {
    /**
     * Calculates the exact Normalized Difference Vegetation Index.
     * @param {Number} nir - Near-Infrared band reflectance (0 to 1)
     * @param {Number} red - Red band reflectance (0 to 1)
     * @returns {Number} NDVI value between -1 and +1
     */
    static calculateNDVI(nir, red) {
        // Prevent Divide by Zero exceptions on edge cases (e.g. invalid sensors)
        const denominator = nir + red;
        if (denominator === 0) return 0;
        
        return parseFloat(((nir - red) / denominator).toFixed(4));
    }

    /**
     * Simulates realistic satellite telemetry based on seasonality and crop type.
     * Over a standard crop cycle, vegetation experiences green-up, peak canopy, and senescence.
     */
    static simulateTelemetry(cropType, date) {
        // Find day of the year (1-365) to map against phenology curve
        const start = new Date(date.getFullYear(), 0, 0);
        const diff = (date - start) + ((start.getTimezoneOffset() - date.getTimezoneOffset()) * 60 * 1000);
        const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));

        let peakDay;
        const baselineNIR = 0.2;
        const baselineRED = 0.15; // Bare soil reflectance baseline
        let maxNIR = 0.8;
        const minRED = 0.05;       // Chlorophyll actively absorbs red light during peak growth

        // Differentiate crops realistically based on Indian agricultural seasons (Kharif/Rabi)
        if (cropType.toLowerCase() === 'rice') {
            peakDay = 240; // Late August peak (Kharif)
        } else if (cropType.toLowerCase() === 'wheat') {
            peakDay = 90;  // Late March peak (Rabi)
            maxNIR = 0.75;
        } else {
            peakDay = 180; // Generic summer crop peak
        }

        // Apply a Gaussian distribution to simulate the biological growth curve
        const sigma = 40; // Spread defines the length of the growing season
        const exponent = -Math.pow(dayOfYear - peakDay, 2) / (2 * Math.pow(sigma, 2));
        const growthFactor = Math.exp(exponent); // Scaling factor [0, 1]

        // Calculate theoretical exact bands 
        let rawNir = baselineNIR + (maxNIR - baselineNIR) * growthFactor;
        let rawRed = baselineRED - (baselineRED - minRED) * growthFactor;

        // Introduce Natural Data Realism / Sensor Noise (+/- 2.5%)
        rawNir += (Math.random() * 0.05) - 0.025;
        rawRed += (Math.random() * 0.05) - 0.025;
        
        // Ensure bounds rigidly remain [0, 1]
        rawNir = Math.max(0, Math.min(1, rawNir));
        rawRed = Math.max(0, Math.min(1, rawRed));

        // Randomly simulate real-world cloud obstruction (20% chance of >60% clouds)
        let cloudCoverage = Math.floor(Math.random() * 100);
        
        // Edge Case Handling: When clouds are thick, optical satellite bands are completely scrambled
        // Clouds reflect almost equally across bands, dragging NDVI erroneously toward 0
        if (cloudCoverage > 60) {
            rawNir = 0.6 + (Math.random() * 0.1); 
            rawRed = 0.6 + (Math.random() * 0.1);
        }

        return {
            nir: parseFloat(rawNir.toFixed(4)),
            red: parseFloat(rawRed.toFixed(4)),
            cloudCoverage
        };
    }

    /**
     * Core processing orchestrator. Extracts, Calculates, Stores, and Aggregates.
     */
    static async processFarmNDVI(farmId) {
        // 1. Validate Target Entity
        const farm = await Farm.findById(farmId);
        if (!farm) throw new Error(`Process Failed: Farm ${farmId} not found.`);
        if (!farm.location || !farm.location.coordinates) {
             throw new Error('Process Failed: Farm boundary geospatial data missing.');
        }

        const today = new Date();

        // 2. Fetch/Simulate distinct Remote Sensing Telemetry
        const telemetry = this.simulateTelemetry(farm.cropType, today);
        const isCloudy = telemetry.cloudCoverage > 60;
        const status = isCloudy ? 'cloud_obscured' : 'valid';

        // 3. Compute the vegetation index using valid bands
        const calculatedNDVI = this.calculateNDVI(telemetry.nir, telemetry.red);

        // 4. Persist raw snapshot
        const snapshot = await SatelliteData.create({
            farmId: farm._id,
            date: today,
            rawBands: { nir: telemetry.nir, red: telemetry.red },
            ndvi: calculatedNDVI,
            cloudCoverage: telemetry.cloudCoverage,
            status: status
        });

        // 5. Aggregate weekly data for Time-Series Analysis
        await this.updateNDVITrend(farm._id);

        return snapshot;
    }

    /**
     * Aggregates daily telemetry into weekly smoothed trends.
     * Implements strict Retry & Fallback data availability algorithms.
     */
    static async updateNDVITrend(farmId) {
        const now = new Date();
        // Snap to Sunday Midnight
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());

        // Fetch all logically valid records for the week. Exclude cloud_obscured noise.
        const validData = await SatelliteData.find({
            farmId: farmId,
            date: { $gte: startOfWeek },
            status: 'valid'
        });

        let weeklyAvg = 0;
        let isFallback = false;
        let history = await NDVIHistory.findOne({ farmId });

        // Instantiate History Document if genesis
        if (!history) {
            history = await NDVIHistory.create({ farmId, weeklyNDVI: [] });
        }

        if (validData.length > 0) {
            // Calculate true mean if data exists
            const sum = validData.reduce((acc, curr) => acc + curr.ndvi, 0);
            weeklyAvg = parseFloat((sum / validData.length).toFixed(4));
        } else {
            // EDGE CASE FALLBACK: Highly cloudy week yielded 0 valid Sentinel passes.
            // Action: Extrapolate from the prior week's baseline average to prevent data gaps.
            isFallback = true;
            if (history.weeklyNDVI.length > 0) {
                weeklyAvg = history.weeklyNDVI[history.weeklyNDVI.length - 1].averageNDVI;
            } else {
                weeklyAvg = 0; // Fail-secure to 0 if literally no history exists globally
            }
        }

        // Upsert the specific week inside the array
        const weekIndex = history.weeklyNDVI.findIndex(w => w.weekStart.getTime() === startOfWeek.getTime());
        
        const weekData = {
            weekStart: startOfWeek,
            averageNDVI: weeklyAvg,
            dataPointsCount: validData.length,
            isFallback: isFallback
        };

        if (weekIndex >= 0) {
            history.weeklyNDVI[weekIndex] = weekData;
        } else {
            history.weeklyNDVI.push(weekData);
        }

        // Recalculate Global Agronomic Trend (Comparing this week to last week)
        let trend = 'insufficient_data';
        const len = history.weeklyNDVI.length;
        if (len >= 2) {
            const current = history.weeklyNDVI[len - 1].averageNDVI;
            const previous = history.weeklyNDVI[len - 2].averageNDVI;
            const absoluteDifference = current - previous;
            
            // Allow a 0.05 tolerance margin for "stable" classification
            if (absoluteDifference > 0.05) trend = 'increasing';
            else if (absoluteDifference < -0.05) trend = 'decreasing';
            else trend = 'stable';
        }

        // Recalculate overall global average across the season
        const totalSum = history.weeklyNDVI.reduce((acc, curr) => acc + curr.averageNDVI, 0);
        history.overallAverage = parseFloat((totalSum / len).toFixed(4));
        history.trend = trend;
        history.lastUpdated = Date.now();

        await history.save();
    }
}

module.exports = SatelliteDataService;
