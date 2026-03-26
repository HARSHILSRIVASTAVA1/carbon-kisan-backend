const Farm = require('../models/Farm');
const CarbonCredit = require('../models/CarbonCredit');
const NDVIHistory = require('../models/NDVIHistory');
const ExternalIntegrationService = require('./ExternalIntegrationService');

class DashboardService {
    
    /**
     * AI Core: Synthesizes cross-domain boundaries into localized human intelligence.
     * Evaluates biological carbon states against volatile market and meteorological conditions.
     */
    static generateIntelligence(carbonTrend, marketTrend, weatherCond) {
        let adviceNodes = [];
        
        // 1. Evaluate Biological Carbon state
        if (carbonTrend === 'increasing') {
            adviceNodes.push('🌾 Soil health is currently robust and improving. Continue your current organic regimens.');
        } else if (carbonTrend === 'decreasing') {
            adviceNodes.push('⚠️ Soil carbon is depleting significantly. Consider implementing cover-cropping or heavy compost inputs before the next season to reverse degradation.');
        } else {
            adviceNodes.push('🌾 Soil conditions are completely stable.');
        }
        
        // 2. Evaluate Financial & Weather Vectors concurrently
        if (weatherCond === 'rainy' || weatherCond === 'stormy') {
            adviceNodes.push('🌧️ Severe rainfall is expected overhead shortly. Prioritize drainage and strictly avoid harvesting immediately to prevent catastrophic crop rot.');
        } else if (marketTrend === 'rising' && weatherCond === 'clear') {
            adviceNodes.push('📈 Market spot prices for your specific crop are actively surging upwards! With clear skies predicted, deliberately delay harvesting for a few days to maximize financial liquidation.');
        } else if (marketTrend === 'falling') {
            adviceNodes.push('📉 Mandi prices are unfortunately trending downward. If your crop is fully mature, strongly consider liquidating your yields immediately to secure profits before further drops.');
        }

        return adviceNodes.join(' ');
    }

    /**
     * Primary Orchestrator natively multiplexing microservices into a unified UX payload.
     * Highly parallelized for pure speed.
     */
    static async getUnifiedDashboard(farmId) {
        // Core Identity fetch
        const farm = await Farm.findById(farmId).lean();
        if (!farm) throw new Error('Farm entity unrecognizable. Verify coordinates.');

        // Concurrent asynchronous resolution of all microservices preventing waterfall blocking
        const [carbonState, ndviState, marketData, weatherData, govSchemes] = await Promise.all([
            CarbonCredit.findOne({ farmId }).lean(),
            NDVIHistory.findOne({ farmId }).lean(), // Optional context
            ExternalIntegrationService.getMandiPrices(farm.cropType),
            ExternalIntegrationService.getWeather(farm.location),
            ExternalIntegrationService.getSchemes(farm.cropType)
        ]);

        const carbonTrend = carbonState?.trend || ndviState?.trend || 'stable';

        // Forge Intelligence String
        const actionableAdvice = this.generateIntelligence(
            carbonTrend,
            marketData.trend,
            weatherData.condition
        );

        // Assembly
        return {
            farmData: { 
                crop: farm.cropType, 
                size_hectares: farm.size 
            },
            carbon: carbonState ? { 
                credits: carbonState.carbonCredits, 
                current_soc: carbonState.soc,
                trend: carbonState.trend, 
                confidence_score: carbonState.confidence 
            } : { status: 'No Carbon computations extracted yet. Please wait for Sentinel pass.' },
            market: marketData,
            weather: weatherData,
            schemes: govSchemes,
            advice: actionableAdvice
        };
    }
}

module.exports = DashboardService;
