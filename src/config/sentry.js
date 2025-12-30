/**
 * Sentry Hata Takibi Yapılandırması
 * Uygulama hatalarını ve performans metriklerini izler
 * Arka plan görevleri ve HTTP istekleri için özel işleyiciler içerir
 */

const Sentry = require('@sentry/node');
const { nodeProfilingIntegration } = require('@sentry/profiling-node');
const logger = require('../utils/logger');

let isInitialized = false;

/**
 * Sentry'yi Başlat
 * Express uygulaması ile entegre eder
 */
const initSentry = (app) => {
    // DSN (Data Source Name) tanımlı değilse başlatma
    if (!process.env.SENTRY_DSN) {
        logger.warn('Sentry DSN bulunamadı, hata takibi devre dışı.');
        return null;
    }

    try {
        Sentry.init({
            dsn: process.env.SENTRY_DSN,
            environment: process.env.NODE_ENV || 'development',
            integrations: [
                // Profiling entegrasyonu
                nodeProfilingIntegration(),
            ],
            // Performans izleme örnekleme oranı (%100)
            tracesSampleRate: 1.0,
            // Profiling örnekleme oranı (%100)
            profilesSampleRate: 1.0,
        });

        isInitialized = true;
        logger.info('Sentry hata takibi başlatıldı');
        return Sentry;
    } catch (error) {
        logger.error(`Sentry başlatma hatası: ${error.message}`);
        return null;
    }
};

/**
 * Manuel Hata Yakalama
 * Arka plan görevleri (cron) vb. için try-catch bloklarında kullanılır
 */
const captureException = (error, context = {}) => {
    if (!isInitialized) return;

    Sentry.withScope((scope) => {
        // Ekstra bağlam bilgileri ekle
        if (context.tags) scope.setTags(context.tags);
        if (context.extra) scope.setExtras(context.extra);
        if (context.user) scope.setUser(context.user);

        Sentry.captureException(error);
    });
};

/**
 * Sentry Hata Middleware
 * Express hatalarını yakalar ve kullanıcı bağlamını ekler
 */
const errorHandler = (err, req, res, next) => {
    if (isInitialized) {
        Sentry.withScope((scope) => {
            // Giriş yapmış kullanıcı varsa bilgisini ekle
            if (req.user) {
                scope.setUser({
                    id: req.user.id,
                    email: req.user.email,
                    username: req.user.username,
                });
            }
            // Hata ID'sini yanıt başlığına ekle (debug için)
            const eventId = Sentry.captureException(err);
            res.setHeader('X-Sentry-ID', eventId);
        });
    }
    next(err);
};

module.exports = {
    initSentry,
    captureException,
    errorHandler,
    Sentry,
};
