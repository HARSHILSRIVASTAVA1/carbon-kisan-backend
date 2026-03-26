const redisClient = require('../config/redis');

/**
 * Service orchestrating external volatile ecosystem integrations.
 * Implements strict distributed caching (Redis) to prevent external API rate-limits and guarantee microsecond latency.
 */
class ExternalIntegrationService {
    
    /**
     * @desc Retrieves current Mandi Market prices with trend indicators
     */
    static async getMandiPrices(cropType) {
        const cacheKey = `mandi_prices:${cropType.toLowerCase()}`;
        
        try {
            // 1. Check Distributed Hash Map (Cache Hit)
            const cachedValue = await redisClient.get(cacheKey);
            if (cachedValue) {
                return JSON.parse(cachedValue);
            }

            // 2. Simulate flaky 3rd Party API (10% chance of 504 Gateway Timeout)
            if (Math.random() < 0.1) throw new Error('External Mandi API Connection Refused');

            // 3. Mathematical generation based on standard MSPs (Minimum Support Prices)
            const basePrice = cropType.toLowerCase() === 'wheat' ? 2275 : (cropType.toLowerCase() === 'rice' ? 2183 : 1800);
            
            // Generate deterministic fluctuation between -150 and +150
            const fluctuation = Math.floor(Math.random() * 300) - 150;
            const trend = fluctuation > 50 ? 'rising' : (fluctuation < -50 ? 'falling' : 'stable');
            
            const marketData = {
                crop: cropType,
                price: `₹${basePrice + fluctuation}/quintal`,
                trend: trend,
                lastUpdated: new Date()
            };

            // 4. Cache Persistence (Expires in 30 minutes)
            await redisClient.set(cacheKey, JSON.stringify(marketData), 'EX', 1800);
            return marketData;

        } catch (err) {
            // GRACEFUL FALLBACK: External APIs CANNOT bring down the core platform.
            console.error(`[ExternalService] Mandi Fetch Failed: ${err.message}. Engaging offline fallback.`);
            return {
                crop: cropType,
                price: 'Data Unavailable (Offline)',
                trend: 'unknown',
                isFallback: true
            };
        }
    }

    /**
     * @desc Retrieves local meteorological conditions
     */
    static async getWeather(locationObj) {
        // Fallback safely if coordinates are missing from the Farm boundary
        const lat = locationObj?.coordinates?.[1] || '0';
        const lng = locationObj?.coordinates?.[0] || '0';
        const cacheKey = `weather:${lat}:${lng}`;

        try {
            const cachedWeather = await redisClient.get(cacheKey);
            if (cachedWeather) return JSON.parse(cachedWeather);

            // Simulate deterministic weather based on day of year to preserve demo realism
            const today = new Date();
            const month = today.getMonth(); // 0-11
            
            let condition = 'clear';
            let rainProb = 5;
            let temp = 30;

            // Monsoon Simulation (June-Sept)
            if (month >= 5 && month <= 8) {
                condition = Math.random() > 0.4 ? 'rainy' : 'cloudy';
                rainProb = Math.floor(Math.random() * 60) + 40; // 40-100%
                temp = 28;
            } else if (month <= 2 || month >= 10) {
                // Winter
                condition = 'clear';
                temp = 18;
            }

            const weatherData = {
                temperature: `${temp + Math.floor(Math.random() * 5)}°C`,
                rainfall: `${rainProb}% probability`,
                condition: condition,
                impact: rainProb > 60 ? 'High Risk of crop lodging or rot.' : 'Favorable for fieldwork.'
            };

            await redisClient.set(cacheKey, JSON.stringify(weatherData), 'EX', 1800);
            return weatherData;

        } catch (err) {
            console.error(`[ExternalService] Weather Fetch Failed: ${err.message}.`);
            return {
                temperature: '--',
                rainfall: '--',
                condition: 'unknown',
                impact: 'Meteorological sensors currently disconnected.'
            };
        }
    }

    /**
     * @desc Curates government agricultural schemes statically mapped to crop types
     */
    static async getSchemes(cropType) {
        // Schemes don't fluctuate wildly by the minute, avoiding Redis overhead
        const universalSchemes = ['PM-Kisan Samman Nidhi', 'Pradhan Mantri Fasal Bima Yojana (PMFBY)'];
        
        let specificSchemes = [];
        if (cropType.toLowerCase() === 'wheat') {
            specificSchemes.push('Rabi Seed Subsidy Scheme');
        } else if (cropType.toLowerCase() === 'rice') {
            specificSchemes.push('Kharif Crop Procurement Guarantee');
        }

        return [...universalSchemes, ...specificSchemes];
    }
}

module.exports = ExternalIntegrationService;
