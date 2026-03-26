const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');

const { apiLimiter } = require('./middleware/rateLimiter');
const errorHandler = require('./middleware/errorHandler');
const swaggerSpecs = require('./config/swagger');
const swaggerUi = require('swagger-ui-express');

// Isolating `.listen` logic from `.use` logic allows zero-cost
// SuperTest/Jest integration testing without fighting EADDRINUSE errors.
const app = express();

// --- 1. Perimeter Edge Security ---
// Injects security headers (HSTS, NoSniff, FrameGuard)
app.use(helmet());

// Cross-Origin gating. In production, this prevents unauthorized frontend domains from making requests.
app.use(cors({
    origin: process.env.NODE_ENV === 'production' ? process.env.ALLOWED_ORIGINS.split(',') : '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true // Crucial for persistent cookie authentication
}));

// --- 2. Payload Sanitization & Exhaution Prevention ---
// OOM (Out of memory) attacks involve sending massive 1GB JSON files slowly.
// This strict 10kb limit abruptly terminates those packets early.
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// --- 3. Bandwidth Optimization ---
// Gzip outgoing responses to massively reduce wire transmission times.
app.use(compression());

// --- 4. Volumetric Distributed Rate Limiting ---
app.use('/api', apiLimiter);

// --- 5. Routing Infrastructure ---
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpecs));

// Standard L7 Load Balancer Healthcheck (AWS ALB, Nginx, Kubernetes Liveness Probes)
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK', uptime: process.uptime() });
});

// Primary Business Logic Modules
// Primary Business Logic Modules
// Primary Business Logic Modules
app.use('/api/v1/satellite', require('./routes/satellite'));
app.use('/api/v1/carbon', require('./routes/carbon'));
app.use('/api/v1/dashboard', require('./routes/dashboard'));
app.use('/api/v1/voice', require('./routes/voice'));

// Explicit Unmapped Router Fallback
// Prevents Express from injecting raw HTML 404 pages which leak stack context
app.all('*', (req, res) => {
    res.status(404).json({ success: false, error: `Protocol mismatch: Cannot trace route ${req.originalUrl}` });
});

// --- 6. The Exception Funnel ---
// Singular exit node for all API exceptions
app.use(errorHandler);

module.exports = app;
