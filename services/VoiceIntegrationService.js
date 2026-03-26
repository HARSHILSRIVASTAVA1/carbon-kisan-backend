const BhashiniClient = require('../utils/bhashiniClient');
const ExternalIntegrationService = require('./ExternalIntegrationService');
const CarbonCredit = require('../models/CarbonCredit');
const Farm = require('../models/Farm');
const redisClient = require('../config/redis');

/**
 * Natural Language Orchestrator translating unstructured human speech
 * into structured backend API calls, then returning a localized audio stream.
 */
class VoiceIntegrationService {
    
    /**
     * Determines user's goal via linguistic intent matching
     */
    static detectIntent(text) {
        text = text.toLowerCase();
        
        // Advanced Regex Matching (Capable of mixed Hindi/English scripts commonly used)
        if (text.match(/(weather|mausam|barsaat|baarish|मौसम|बारिश)/)) return 'GET_WEATHER';
        if (text.match(/(mandi|price|rate|bhav|daam|bazaar|मंडी|भाव|दाम|बाजार)/)) return 'GET_MANDI_PRICE';
        if (text.match(/(carbon|credit|soil|mitti|कार्बन|क्रेडिट|मिट्टी|paisa)/)) return 'GET_CARBON_STATUS';
        if (text.match(/(scheme|yojana|sarkari|योजना|सरकारी)/)) return 'GET_SCHEMES';
        
        return 'UNKNOWN';
    }

    static async handleQuery(farmId, payload) {
        // 1. INPUT RESOLUTION (Voice vs Text Fallback)
        let queryText = payload.text;
        if (payload.audio) {
            // Converts Voice stream into Text synchronously
            queryText = await BhashiniClient.sendAudioToBhashini(payload.audio);
        }
        if (!queryText) throw new Error("Audio stream empty or unprocessable.");

        // 2. CONVERSATIONAL CONTEXT ENGINE (Persistence state)
        // Helps system remember previous sentences if user asks "Aur mandi me?"
        const sessionKey = `conversation_context:${farmId}`;
        let context = await redisClient.get(sessionKey);
        context = context ? JSON.parse(context) : {};

        // 3. INTENT RECOGNITION
        let intent = this.detectIntent(queryText);

        // State Machine Fallback (Missing Intent resolution)
        if (intent === 'UNKNOWN' && context.lastIntent) {
             // Example: User asked for wheat price, next message says "Aur jowar?"
             intent = context.lastIntent; 
        }

        // Validate physical farm boundary
        const farm = await Farm.findById(farmId).lean();
        if(!farm) throw new Error('Farm coordinates missing.');

        // 4. MICROSERVICE MAPPING & NLP RESPONSE GENERATION
        let textResponse = '';
        
        switch (intent) {
            case 'GET_WEATHER':
                const weather = await ExternalIntegrationService.getWeather(farm.location);
                let w_advice = weather.impact.includes('High Risk') ? 'कृपया अपनी फसल का ध्यान रखें और कटाई रोकें।' : 'खेती के लिए मौसम अनुकूल है।';
                textResponse = `आज का मौसम ${weather.condition} रहेगा। तापमान ${weather.temperature} है और बारिश की संभावना ${weather.rainfall} है। ${w_advice}`;
                break;
                
            case 'GET_MANDI_PRICE':
                const market = await ExternalIntegrationService.getMandiPrices(farm.cropType);
                const trendTranslation = market.trend === 'rising' ? 'बढ़त' : (market.trend === 'falling' ? 'गिरावट' : 'स्थिरता');
                textResponse = `आज आपके नज़दीकी मंडी में ${market.crop} का ताज़ा भाव ${market.price} है। बाज़ार में अभी ${trendTranslation} देखी जा रही है।`;
                break;
                
            case 'GET_CARBON_STATUS':
                const credit = await CarbonCredit.findOne({ farmId }).lean();
                if(!credit) {
                    textResponse = 'आपका सैटेलाइट कार्बन डेटा अभी प्रोसेस हो रहा है। कृपया कल दुबारा चेक करें।';
                } else {
                    let healthTranslation = credit.trend === 'increasing' ? 'बेहतर हो रहा है' : (credit.trend === 'decreasing' ? 'घट रहा है' : 'स्थिर है');
                    textResponse = `नमस्ते! आपकी ज़मीन का स्वास्थ्य ${healthTranslation}। अभी तक आपने सफलतापूर्वक ${credit.carbonCredits} कार्बन क्रेडिट्स कमाए हैं, जिन्हें आप बाज़ार में बेच सकते हैं।`;
                }
                break;
                
            case 'GET_SCHEMES':
                const schemes = await ExternalIntegrationService.getSchemes(farm.cropType);
                textResponse = `आपके ${farm.cropType} फसल के लिए मुख्य सरकारी योजनाएं हैं: ${schemes.join(' और ')}। अधिक जानकारी के लिए नज़दीकी किसान केंद्र जाएं।`;
                break;
                
            default:
                textResponse = "माफ कीजिए, मैं समझ नहीं पाया। कृपया मौसम, मंडी, या कार्बन क्रेडिट के बारे में स्पष्ट पूछें।";
        }

        // 5. CACHE STATE TRANSITION (TTL: 5 Mins)
        await redisClient.set(sessionKey, JSON.stringify({ lastIntent: intent }), 'EX', 300);

        // 6. SYNTHESIZE SPEECH OUTPUT
        const audioResponse = await BhashiniClient.convertTextToSpeech(textResponse, 'hi');

        return {
            queryRecognized: queryText,
            intentDetected: intent,
            textResponse,
            audioResponse
        };
    }
}

module.exports = VoiceIntegrationService;
