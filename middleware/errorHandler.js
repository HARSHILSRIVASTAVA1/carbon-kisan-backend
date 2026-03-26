const errorHandler = (err, req, res, next) => {
    let error = { ...err };
    error.message = err.message;

    // Internal stack trace logging bypassing APM overhead in local dev
    if (process.env.NODE_ENV !== 'production') {
        console.error(`[Global Error Intercept] ${err.stack}`);
    } else {
        // Hook for external APM tools (Datadog/NewRelic)
    }

    // 1. Invalid MongoDB Lookup Cast
    if (err.name === 'CastError') {
        error = new Error(`Resource format invalid for database lookup.`);
        error.statusCode = 404;
    }

    // 2. Uniqueness Constraint Violation
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue)[0];
        error = new Error(`Conflict: Provided [${field}] is already registered.`);
        error.statusCode = 409; // 409 Conflict fits specification better than 400
    }

    // 3. Document Schema Constraints
    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors).map(val => val.message);
        error = new Error(`Schema Violation: ${messages.join(', ')}`);
        error.statusCode = 400;
    }

    // 4. Express Body Payload Exceeded
    if (err.type === 'entity.too.large') {
        error = new Error('HTTP Payload size exceeds maximum bounds.');
        error.statusCode = 413;
    }

    // 5. Express JSON Parsing Syntax Error
    if (err.type === 'entity.parse.failed') {
        error = new Error('Malformed JSON syntax provided.');
        error.statusCode = 400;
    }

    // Immutable Error Response Shape Guarantee
    res.status(error.statusCode || 500).json({
        success: false,
        error: error.message || 'Fatal Internal Exception'
    });
};

module.exports = errorHandler;
