/**
 * Merkezi Loader Modülü
 * Tüm harici bağlantıları doğru sırayla başlatır
 * Singleton pattern ile tekil bağlantı garantisi sağlar
 */

const { connectDatabase, mongoose } = require('../config/database');
const { connectRedis, getRedisClient, closeRedis } = require('../config/redis');
const { connectRabbitMQ, getChannel, getConnection, closeRabbitMQ, QUEUES } = require('../config/rabbitmq');
const logger = require('../utils/logger');

/**
 * Tüm Harici Bağlantıları Başlat
 * Sırasıyla: MongoDB -> Redis -> RabbitMQ
 * Biri başarısız olursa hata fırlatır
 */
const init = async () => {
    try {
        // 1. MongoDB bağlantısı (en kritik, önce başlar)
        await connectDatabase();
        logger.info('Loader: MongoDB bağlandı');

        // 2. Redis bağlantısı (cache ve session için)
        connectRedis();
        logger.info('Loader: Redis bağlandı');

        // 3. RabbitMQ bağlantısı (mesaj kuyruğu)
        await connectRabbitMQ();
        logger.info('Loader: RabbitMQ bağlandı');

        logger.info('Tüm bağlantılar başarıyla kuruldu');

        return {
            mongoose,
            redis: getRedisClient(),
            rabbitmq: { channel: getChannel(), connection: getConnection() },
        };
    } catch (error) {
        logger.error(`Loader başlatma hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Tüm Bağlantıları Kapat
 * Graceful shutdown için çağrılır
 * Uygulama kapanırken kaynakları temizler
 */
const shutdown = async () => {
    try {
        await closeRedis();
        await closeRabbitMQ();
        await mongoose.connection.close();
        logger.info('Tüm bağlantılar kapatıldı');
    } catch (error) {
        logger.error(`Kapatma hatası: ${error.message}`);
        throw error;
    }
};

module.exports = {
    init,
    shutdown,
    // Doğrudan erişim için yeniden export
    mongoose,
    getRedisClient,
    getChannel,
    getConnection,
    QUEUES,
};
