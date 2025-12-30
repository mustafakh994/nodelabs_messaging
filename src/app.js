/**
 * Express Uygulama Yapılandırması
 * Middleware, route tanımlamaları ve hata yönetimi
 * Sunucu mantığından ayrıştırılmıştır (test edilebilirlik için)
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');

const { swaggerSpec } = require('./config/swagger');
const { initSentry } = require('./config/sentry');
const { apiLimiter } = require('./api/middlewares/rateLimiter');
const logger = require('./utils/logger');

// Route importları
const {
    authRoutes,
    userRoutes,
    conversationRoutes,
    messageRoutes,
} = require('./api/routes');

// Express uygulamasını oluştur
const app = express();

// Sentry başlatma
const Sentry = initSentry(app);

// Sentry İstek İzleyici (ilk middleware olmalı)
if (Sentry && Sentry.Handlers) {
    app.use(Sentry.Handlers.requestHandler());
    app.use(Sentry.Handlers.tracingHandler());
}

// Güvenlik middleware'i (HTTP başlıklarını düzenler)
app.use(helmet());

// CORS yapılandırması
app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
}));

// Body parser (JSON ve URL-encoded)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Rate limiting (API endpointleri için)
app.use('/api/', apiLimiter);

// Geliştirme ortamında istek loglama
if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
        logger.debug(`${req.method} ${req.path}`);
        next();
    });
}

// Sağlık kontrolü endpoint'i
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

// API Dökümantasyonu (Swagger UI)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customCss: '.swagger-ui .topbar { display: none }',
    customSiteTitle: 'NodeLabs Mesajlaşma API',
}));

// API Rotaları
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/messages', messageRoutes);

// 404 (Bulunamadı) işleyici
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Endpoint bulunamadı',
    });
});

// Sentry Hata İzleyici (diğer hata middleware'lerinden önce olmalı)
if (Sentry && Sentry.Handlers) {
    app.use(Sentry.Handlers.errorHandler());
}

// Sentry için kullanıcı bağlamı ekleyen özel hata işleyici
const { errorHandler: sentryErrorHandler } = require('./config/sentry');
app.use(sentryErrorHandler);

// Global Hata Yönetimi
app.use((err, req, res, next) => {
    logger.error(`İşlenmeyen hata: ${err.message}`, { stack: err.stack });

    // Mongoose validasyon hatası
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Validasyon hatası',
            errors: Object.values(err.errors).map((e) => e.message),
        });
    }

    // Mongoose CastError (Geçersiz ID formatı)
    if (err.name === 'CastError') {
        return res.status(400).json({
            success: false,
            message: 'Geçersiz ID formatı',
        });
    }

    // JWT hataları (middleware'de yakalanmayanlar)
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
        return res.status(401).json({
            success: false,
            message: 'Kimlik doğrulama hatası',
        });
    }

    // Varsayılan sunucu hatası
    res.status(err.status || 500).json({
        success: false,
        message: process.env.NODE_ENV === 'production'
            ? 'Sunucu hatası'
            : err.message,
    });
});

module.exports = app;
