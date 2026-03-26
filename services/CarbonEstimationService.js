const Farm = require('../models/Farm');
const NDVIHistory = require('../models/NDVIHistory');
const CarbonCredit = require('../models/CarbonCredit');
const CarbonHistory = require('../models/CarbonHistory');

/**
 * Core Domain Service transforming optical satellite reflectance into measurable Carbon Credits.
 * Utilizes established biological heuristics replacing bare formulas.
 */
class CarbonEstimationService {
    
    /**
     * Determines Biological Sequestration capacity based on root depth & biomass density.
     */
    static getCropFactor(cropType) {
        const factors = {
            'wheat': 1.5, // High root-depth pushing carbon deeper into soil profile
            'rice': 1.1,  // High biomass, but anaerobic flooded conditions emit methane which offsets net-carbon slightly
            'sugarcane': 1.8, // Massive above & below-ground biomass
            'cotton': 1.2,
            'default': 1.0
        };
        return factors[cropType?.toLowerCase()] || factors['default'];
    }

    /**
     * Data Reliability algorithm.
     * Evaluates the integrity of the underlying Sentinel optical data.
     * If too many weeks were flagged as 'isFallback' (Cloud-Obscured), we must degrade the confidence 
     * level to prevent issuing fraudulent credits on guessed data.
     */
    static calculateConfidence(historyNodes) {
        if (!historyNodes || historyNodes.length === 0) return 'low';
        
        const fallbackCount = historyNodes.filter(node => node.isFallback).length;
        const fallbackRatio = fallbackCount / historyNodes.length;
        
        if (fallbackRatio > 0.3) return 'low';    // >30% missing/cloudy data (highly unreliable period)
        if (fallbackRatio > 0.1) return 'medium'; // 10-30% missing data (moderate certainty)
        return 'high';                            // <10% missing data (excellent solar visibility, high trust)
    }

    /**
     * NLP Generator creating a defensible textual trail for the Dashboard.
     */
    static generateExplanation(trend, confidence, cropType, isDegrading) {
        const confStr = confidence === 'high' 
            ? 'highly reliable' 
            : (confidence === 'medium' ? 'moderately reliable' : 'estimated with low confidence due to severe cloud obstruction');
            
        const socAction = isDegrading ? 'depleting' : 'accumulating';
        const trendContext = trend === 'stable' ? 'holding stable' : trend;
        
        return `The biological health trend is currently ${trendContext} during the ${cropType} lifecycle. Based on ${confStr} satellite telemetry, Soil Organic Carbon (SOC) is assessed to be actively ${socAction}.`;
    }

    /**
     * Orchestrates the primary transformation from Optical to Carbon dimensions.
     */
    static async estimate(farmId) {
        // 1. Fetch cross-domain boundaries
        const farm = await Farm.findById(farmId).lean();
        if (!farm) throw new Error(`Critial Integrity Fault: Farm ${farmId} untraceable.`);

        const history = await NDVIHistory.findOne({ farmId }).lean();
        if (!history || history.weeklyNDVI.length === 0) {
            throw new Error('Insufficient NDVI time-series pipeline data to construct Carbon Matrix.');
        }

        // 2. Extract heuristics
        const cropFactor = this.getCropFactor(farm.cropType);
        const confidence = this.calculateConfidence(history.weeklyNDVI);
        
        // 3. Impliment the Conservatism Principle (Carbon Core Doctrine)
        // If data is cloudy, we slash the generated credits artificially to prevent over-crediting
        let confidenceMultiplier = 1.0;
        if (confidence === 'medium') confidenceMultiplier = 0.85; // 15% penalty
        if (confidence === 'low') confidenceMultiplier = 0.65;    // 35% penalty

        // 4. Extract absolute latest biometrics
        const latestNDVI = history.weeklyNDVI[history.weeklyNDVI.length - 1].averageNDVI;
        
        // 5. Incorporate Biological Trajectory (Trend modifiers)
        let trendModifier = 1.0;
        if (history.trend === 'increasing') trendModifier = 1.05; // 5% algorithmic boost for active growth
        if (history.trend === 'decreasing') trendModifier = 0.95; // 5% penalty for senescence
        
        // 6. SOC Formula (Hypothetical Agronomic Model)
        // Base SOC for barren land ~ 10 tons/ha.
        // Peak vegetation (NDVI 0.85) adds up to 20 tons based on crop capacity.
        const baseSOC = 10; 
        const calculatedSOC = baseSOC + (latestNDVI * 20 * cropFactor * trendModifier);
        
        // Apply conservatism discount ensuring rigorous scientific boundaries
        const conservativeSOC = parseFloat((calculatedSOC * confidenceMultiplier).toFixed(2));

        // 7. CO2 Equivalent Mapping
        // 1 ton of SOC sequesters exactly 3.67 tons of atmospheric CO2.
        const co2Equivalent = conservativeSOC * farm.size * 3.67;
        
        // Calculate Deltas: Credits are only issued based on increases from the barren baseline
        const baselineCO2e = baseSOC * farm.size * 3.67;
        let generatedCredits = parseFloat((co2Equivalent - baselineCO2e).toFixed(2));
        
        // Absolute Floor constraint. Degraded soil yields 0 credits, never negative debt.
        if (generatedCredits < 0) generatedCredits = 0;

        // 8. Natural Language Synthesis
        const isDegrading = history.trend === 'decreasing' && latestNDVI < 0.3;
        const explanation = this.generateExplanation(history.trend, confidence, farm.cropType, isDegrading);
        const status = history.trend === 'increasing' ? 'improving' : (history.trend === 'decreasing' ? 'declining' : 'estimated');

        // 9. State Persistence
        const resultObj = {
            farmId: farm._id,
            soc: conservativeSOC,
            carbonCredits: generatedCredits,
            confidence: confidence,
            trend: history.trend,
            status: status,
            explanation: explanation,
            timestamp: Date.now()
        };

        // Singleton Mutator
        let creditDoc = await CarbonCredit.findOne({ farmId: farm._id });
        if (creditDoc) {
            Object.assign(creditDoc, resultObj);
            await creditDoc.save();
        } else {
            creditDoc = await CarbonCredit.create(resultObj);
        }

        // Time-series Archive
        let historyDoc = await CarbonHistory.findOne({ farmId: farm._id });
        if (!historyDoc) {
             historyDoc = await CarbonHistory.create({ farmId: farm._id, history: [] });
        }
        
        historyDoc.history.push({
            date: Date.now(),
            soc: conservativeSOC,
            carbonCredits: generatedCredits,
            trend: history.trend,
            confidence: confidence
        });
        await historyDoc.save();

        return creditDoc;
    }
}

module.exports = CarbonEstimationService;
