const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

/**
 * Socket.IO authentication middleware
 * Verifies JWT token from handshake
 */
const socketAuth = (socket, next) => {
    try {
        // Get token from handshake auth or query
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;

        if (!token) {
            logger.warn('Socket connection rejected: No token provided');
            return next(new Error('Authentication error: No token provided'));
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Attach user info to socket
        socket.user = {
            id: decoded.userId,
            email: decoded.email,
            username: decoded.username,
        };

        logger.debug(`Socket authenticated for user: ${decoded.username}`);
        next();
    } catch (error) {
        logger.error(`Socket auth error: ${error.message}`);
        logger.error(`Received Token: ${token ? token.substring(0, 20) + '...' : 'NONE'}`);
        logger.error(`Configured Secret: ${process.env.JWT_SECRET ? 'Exists (Len: ' + process.env.JWT_SECRET.length + ')' : 'MISSING'}`);

        if (error.name === 'TokenExpiredError') {
            return next(new Error('Authentication error: Token expired'));
        }

        if (error.name === 'JsonWebTokenError') {
            return next(new Error('Authentication error: Invalid token'));
        }

        return next(new Error('Authentication error'));
    }
};

module.exports = { socketAuth };
