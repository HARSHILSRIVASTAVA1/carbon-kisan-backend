const swaggerJsDoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Carbon-Kisan Enterprise API',
            version: '2.0.0',
            description: 'Production-ready platform enforcing strict distributed architecture constraints.'
        },
        servers: [
            { url: process.env.CLIENT_URL, description: 'Active Environment' }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            }
        },
        security: [{ bearerAuth: [] }]
    },
    apis: ['./routes/*.js', './controllers/*.js']
};

module.exports = swaggerJsDoc(options);
