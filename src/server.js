/**
 * Sunucu Giriş Noktası
 * Uygulamayı başlatır, bağlantıları kurar ve Socket.IO'yu yapılandırır
 * Graceful shutdown ile temiz kapanış sağlar
 */

require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');

const app = require('./app');
const loader = require('./loaders');
const { initializeSocket } = require('./socket/socketHandler');
const { initializeCronJobs } = require('./jobs/cronScheduler');
const { messageSubscriber } = require('./subscribers');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

/**
 * Ana Başlatma Fonksiyonu
 * Tüm bileşenleri sırasıyla başlatır
 */
const startServer = async () => {
    try {
        // Harici bağlantıları başlat (MongoDB, Redis, RabbitMQ)
        await loader.init();

        // HTTP sunucusu oluştur
        const server = http.createServer(app);

        // Socket.IO yapılandır
        const io = new Server(server, {
            cors: {
                origin: process.env.CORS_ORIGIN || '*',
                methods: ['GET', 'POST'],
                credentials: true,
            },
            pingTimeout: 60000,
            pingInterval: 25000,
        });

        // Socket.IO handler'larını başlat
        initializeSocket(io);

        // RabbitMQ consumer için Socket.IO instance'ını ayarla
        messageSubscriber.setSocketIO(io);

        // RabbitMQ consumer'ı başlat
        await messageSubscriber.startConsumer();

        // Cron job'ları başlat
        initializeCronJobs();

        // Sunucuyu dinlemeye al
        server.listen(PORT, () => {
            logger.info(`Sunucu ${PORT} portunda çalışıyor`);
            logger.info(`API Dökümanları: http://localhost:${PORT}/api-docs`);
            logger.info(`Ortam: ${process.env.NODE_ENV || 'development'}`);
        });

        // Graceful Shutdown (Temiz Kapanış) Yönetimi
        const gracefulShutdown = async (signal) => {
            logger.info(`${signal} sinyali alındı. Sunucu kapatılıyor...`);

            // Yeni bağlantıları kabul etmeyi durdur
            server.close(async () => {
                logger.info('HTTP sunucusu kapatıldı');

                try {
                    // Tüm bağlantıları temiz bir şekilde kapat
                    await loader.shutdown();
                    logger.info('Tüm kaynaklar temizlendi. Güle güle!');
                    process.exit(0);
                } catch (error) {
                    logger.error(`Kapatma sırasında hata: ${error.message}`);
                    process.exit(1);
                }
            });

            // 10 saniye içinde kapanmazsa zorla kapat
            setTimeout(() => {
                logger.error('Zorla kapatma - zaman aşımı');
                process.exit(1);
            }, 10000);
        };

        // Sinyal dinleyicileri
        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));

        // İşlenmeyen hatalar için
        process.on('unhandledRejection', (reason, promise) => {
            logger.error(`İşlenmeyen Promise Reddi: ${reason}`);
        });

        process.on('uncaughtException', (error) => {
            logger.error(`Yakalanmamış Hata: ${error.message}`);
            gracefulShutdown('uncaughtException');
        });

    } catch (error) {
        logger.error(`Sunucu başlatma hatası: ${error.message}`);
        process.exit(1);
    }
};

// Sunucuyu başlat
startServer();
