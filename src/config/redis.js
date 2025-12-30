/**
 * Redis Configürasyon
 * Önbellek ve oturum yönetimi için Redis istemcisi ayarları
 * Yeniden bağlanma stratejisi ve hata yönetimi içerir
 */

const Redis = require('ioredis');
const logger = require('../utils/logger');

let redisClient = null;

/**
 * Redis Bağlantısını Kur
 * Singleton pattern: Tek bir istemci örneği oluşturur
 * Otomatik yeniden bağlanma (retry strategy) yapılandırılmıştır
 */
const connectRedis = () => {
    try {
        redisClient = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT) || 6379,
            // Yeniden bağlanma stratejisi: Artan bekleme süreleri
            retryStrategy: (times) => {
                const delay = Math.min(times * 50, 2000); // Max 2 saniye bekle
                return delay;
            },
            maxRetriesPerRequest: 3,
        });

        // Olay dinleyicileri
        redisClient.on('connect', () => {
            logger.info('Redis istemcisi bağlandı');
        });

        redisClient.on('error', (err) => {
            logger.error(`Redis bağlantı hatası: ${err.message}`);
        });

        redisClient.on('close', () => {
            logger.warn('Redis bağlantısı kapandı');
        });

        redisClient.on('reconnecting', () => {
            logger.info('Redis yeniden bağlanıyor...');
        });

        return redisClient;
    } catch (error) {
        logger.error(`Redis başlatma hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Redis İstemcisini Getir
 * Bağlantı yoksa yeni oluşturur, varsa mevcutu döner
 */
const getRedisClient = () => {
    if (!redisClient) {
        return connectRedis();
    }
    return redisClient;
};

/**
 * Redis Bağlantısını Kapat
 * Uygulama kapanırken temiz çıkış için kullanılır
 */
const closeRedis = async () => {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
        logger.info('Redis bağlantısı kapatıldı');
    }
};

module.exports = { connectRedis, getRedisClient, closeRedis };
