/**
 * RabbitMQ Yapılandırması
 * Mesaj kuyruğu bağlantı ayarları ve kuyruk tanımları
 * AMQP protokolü üzerinden iletişim sağlar
 */

const amqp = require('amqplib');
const logger = require('../utils/logger');

let connection = null;
let channel = null;

// Kuyruk isimleri sabitleri
const QUEUES = {
    MESSAGE_SENDING: 'message_sending_queue', // Mesaj gönderim kuyruğu
};

/**
 * RabbitMQ'ya Bağlan
 * Bağlantı ve kanal oluşturur
 * Gerekli kuyrukları (Assert Queues) tanımlar
 */
const connectRabbitMQ = async () => {
    try {
        // Bağlantıyı kur
        connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost:5672');

        // Kanal oluştur
        channel = await connection.createChannel();

        // Kuyrukları tanımla (yoksa oluşturur)
        await channel.assertQueue(QUEUES.MESSAGE_SENDING, {
            durable: true, // Sunucu yeniden başlasa bile kuyruk korunur
            arguments: {
                'x-message-ttl': 86400000, // 24 saat mesaj ömrü (TTL)
            },
        });

        logger.info('RabbitMQ bağlandı ve kuyruklar hazırlandı');

        // Bağlantı kapanma olayını dinle
        connection.on('close', () => {
            logger.warn('RabbitMQ bağlantısı kapandı');
            channel = null;
            connection = null;
        });

        connection.on('error', (err) => {
            logger.error(`RabbitMQ bağlantı hatası: ${err.message}`);
        });

        return { connection, channel };
    } catch (error) {
        logger.error(`RabbitMQ bağlantısı başarısız: ${error.message}`);
        throw error;
    }
};

/**
 * Aktif Kanalı Getir
 * Yayınlama (publish) ve tüketme (consume) işlemleri için
 */
const getChannel = () => {
    if (!channel) {
        throw new Error('RabbitMQ kanalı başlatılmamış. Önce connectRabbitMQ çağırın.');
    }
    return channel;
};

/**
 * Bağlantı Nesnesini Getir
 */
const getConnection = () => {
    return connection;
};

/**
 * RabbitMQ Bağlantısını Kapat
 * Kaynakları serbest bırakır
 */
const closeRabbitMQ = async () => {
    try {
        if (channel) {
            await channel.close();
            channel = null;
        }
        if (connection) {
            await connection.close();
            connection = null;
        }
        logger.info('RabbitMQ bağlantısı kapatıldı');
    } catch (error) {
        logger.error(`RabbitMQ kapatma hatası: ${error.message}`);
    }
};

module.exports = {
    connectRabbitMQ,
    getChannel,
    getConnection,
    closeRabbitMQ,
    QUEUES,
};
