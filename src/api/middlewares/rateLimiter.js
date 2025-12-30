/**
 * Rate Limiter Middleware
 * İstek sayısını kontrol ederek API'yi kötüye kullanımdan korur
 */

const rateLimit = require('express-rate-limit');
const logger = require('../../utils/logger');

/**
 * Genel API Rate Limiter
 * 15 dakikada maksimum 100 istek kabul edilir
 * Aşırı istek yapan IP'ler geçici olarak engellenir
 */
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 dakika
    max: 100, // Maksimum istek sayısı
    message: {
        success: false,
        message: 'Çok fazla istek gönderdiniz, lütfen daha sonra tekrar deneyin.',
    },
    handler: (req, res, next, options) => {
        logger.warn(`Rate limit aşıldı - IP: ${req.ip}`);
        res.status(429).json(options.message);
    },
    standardHeaders: true, // RateLimit-* başlıklarını döndür
    legacyHeaders: false, // X-RateLimit-* başlıklarını kaldır
});

/**
 * Kimlik Doğrulama Rate Limiter
 * Brute-force saldırılarına karşı ekstra koruma sağlar
 * 15 dakikada sadece 10 giriş denemesine izin verir
 */
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 dakika
    max: 10, // Çok daha sıkı limit
    message: {
        success: false,
        message: 'Çok fazla giriş denemesi yaptınız, lütfen biraz bekleyin.',
    },
    handler: (req, res, next, options) => {
        logger.warn(`Auth rate limit aşıldı - IP: ${req.ip}`);
        res.status(429).json(options.message);
    },
    standardHeaders: true,
    legacyHeaders: false,
});

/**
 * Mesaj Gönderme Rate Limiter
 * Spam mesajları engellemek için kullanıcı bazlı kontrol
 * Dakikada 60 mesaj gönderme hakkı tanınır
 */
const messageLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 dakika
    max: 60, // Dakikada maksimum mesaj
    message: {
        success: false,
        message: 'Çok hızlı mesaj gönderiyorsunuz, biraz yavaşlayın.',
    },
    keyGenerator: (req) => req.user?.id || req.ip, // Kullanıcı ID veya IP bazlı
    standardHeaders: true,
    legacyHeaders: false,
});

module.exports = {
    apiLimiter,
    authLimiter,
    messageLimiter,
};
