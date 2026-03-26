const jwt = require('jsonwebtoken');
const util = require('util');
const User = require('../models/User');

// Promisify CPU-bound crypto function to prevent event loop blocking
const verifyJwt = util.promisify(jwt.verify);

const protect = async (req, res, next) => {
    let token;
    
    // Check Authorization Header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return res.status(401).json({ success: false, error: 'Authorization header payload missing.' });
    }

    try {
        // Non-blocking signature validation
        const decoded = await verifyJwt(token, process.env.JWT_SECRET);

        // Fetch user object using lean() to avoid heavy Mongoose Document hydration
        const user = await User.findById(decoded.id).select('+passwordChangedAt').lean();

        if (!user) {
             return res.status(401).json({ success: false, error: 'User origin account has been purged.' });
        }

        // Validate token staleness against password modifications
        if (user.passwordChangedAt) {
            const changedTimestamp = parseInt(user.passwordChangedAt.getTime() / 1000, 10);
            if (decoded.iat < changedTimestamp) {
                return res.status(401).json({ success: false, error: 'Credentials invalidated. Please re-authenticate.' });
            }
        }

        req.user = user;
        next();
    } catch (err) {
        const errorMsg = err.name === 'TokenExpiredError' 
            ? 'Session TTL expired.' 
            : 'Cryptographic signature invalid.';
        return res.status(401).json({ success: false, error: errorMsg });
    }
};

module.exports = { protect };
