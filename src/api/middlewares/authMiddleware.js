/**
 * Kimlik Doğrulama Middleware
 * JWT token kontrolü yaparak kullanıcıyı doğrular
 * Korumalı route'lara erişim için bu middleware gereklidir
 */

const jwt = require('jsonwebtoken');
const logger = require('../../utils/logger');
const { getRedisClient } = require('../../config/redis');

/**
 * JWT Token Doğrulama
 * Authorization header'ından gelen Bearer token'ı kontrol eder
 * Geçerli token varsa kullanıcı bilgisini req.user'a ekler
 */
const authMiddleware = async (req, res, next) => {
    try {
        // Header'dan token'ı al
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'Yetkilendirme token\'ı bulunamadı',
            });
        }

        // "Bearer " kısmını ayır ve token'ı al
        const token = authHeader.split(' ')[1];

        // Token kara listede mi kontrol et
        const redis = getRedisClient();
        const isBlacklisted = await redis.get(`blacklist:${token}`);

        if (isBlacklisted) {
            return res.status(401).json({
                success: false,
                message: 'Geçersiz token - oturum sonlandırılmış',
            });
        }

        // Token'ı doğrula ve decode et
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Kullanıcı bilgisini request'e ekle
        req.user = {
            id: decoded.userId,
            email: decoded.email,
            username: decoded.username,
        };

        logger.debug(`Kullanıcı doğrulandı: ${decoded.email}`);
        next();
    } catch (error) {
        // Token geçersiz veya süresi dolmuş
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token süresi dolmuş, lütfen tekrar giriş yapın',
            });
        }

        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Geçersiz token formatı',
            });
        }

        logger.error(`Auth hatası: ${error.message}`);
        return res.status(401).json({
            success: false,
            message: 'Kimlik doğrulama başarısız',
        });
    }
};

module.exports = { authMiddleware };
