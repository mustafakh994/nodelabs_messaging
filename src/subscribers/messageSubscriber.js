/**
 * Mesaj Abonesi (Message Subscriber)
 * RabbitMQ'dan mesaj tüketen consumer
 * Publisher/Subscriber pattern implementasyonu
 */

const { getChannel, QUEUES } = require('../config/rabbitmq');
const { messageRepository, conversationRepository, autoMessageRepository } = require('../repositories');
const redisService = require('../services/redisService');
const { captureException } = require('../config/sentry');
const logger = require('../utils/logger');

// Socket.IO instance (server.js tarafından set edilir)
let io = null;

/**
 * Socket.IO Instance'ını Ayarla
 * Real-time bildirimler için gerekli
 */
const setSocketIO = (socketIO) => {
    io = socketIO;
};

/**
 * Otomatik Mesajı İşle
 * Kuyruktan gelen mesaj verisini alır
 * Gerçek mesaja çevirir ve Socket.IO ile iletir
 */
const processAutoMessage = async (data) => {
    const { autoMessageId, senderId, receiverId, content } = data;

    try {
        // Gönderen ve alıcı arasında sohbet bul veya oluştur
        const conversation = await conversationRepository.findOrCreate([senderId, receiverId]);

        // Gerçek mesajı oluştur
        const message = await messageRepository.create({
            conversation: conversation._id,
            sender: senderId,
            content,
        });

        // AutoMessage durumunu "gönderildi" olarak güncelle
        await autoMessageRepository.markAsSent(autoMessageId);

        // Real-time bildirim gönder (Socket.IO varsa)
        if (io) {
            const receiverSocketId = await redisService.getUserSocket(receiverId);

            if (receiverSocketId) {
                // Mesaj alındı bildirimi
                io.to(receiverSocketId).emit('message_received', {
                    message: {
                        id: message._id,
                        conversationId: conversation._id,
                        sender: {
                            id: message.sender._id,
                            username: message.sender.username,
                            email: message.sender.email,
                        },
                        content: message.content,
                        isRead: message.isRead,
                        createdAt: message.createdAt,
                    },
                });

                // Yeni mesaj bildirimi (toast/notification için)
                io.to(receiverSocketId).emit('new_message_notification', {
                    conversationId: conversation._id,
                    message: {
                        id: message._id,
                        content: message.content,
                        sender: {
                            id: senderId,
                            username: message.sender.username,
                        },
                        createdAt: message.createdAt,
                    },
                });
            }
        }

        logger.info(`Otomatik mesaj işlendi: ${autoMessageId}`);
    } catch (error) {
        logger.error(`Otomatik mesaj işleme hatası ${autoMessageId}: ${error.message}`);
        captureException(error, {
            tags: { component: 'subscriber', operation: 'process_auto_message' },
            extra: { autoMessageId }
        });
        error.permanent = false; // Yeniden deneme için
        throw error;
    }
};

/**
 * Consumer'ı Başlat
 * Kuyruktan mesaj dinlemeye başlar
 * Her mesaj için processAutoMessage çağrılır
 */
const startConsumer = async () => {
    try {
        const channel = getChannel();

        await channel.consume(
            QUEUES.MESSAGE_SENDING,
            async (msg) => {
                if (msg === null) return;

                try {
                    const data = JSON.parse(msg.content.toString());
                    logger.info(`Kuyruktan mesaj alındı: ${data.autoMessageId}`);

                    await processAutoMessage(data);

                    // Mesajı onayla (acknowledge)
                    channel.ack(msg);
                    logger.debug(`Mesaj onaylandı: ${data.autoMessageId}`);
                } catch (error) {
                    logger.error(`Mesaj işleme hatası: ${error.message}`);

                    // Geçici hata ise yeniden kuyruğa ekle
                    const shouldRequeue = !error.permanent;
                    channel.nack(msg, false, shouldRequeue);
                }
            },
            {
                noAck: false, // Manuel onay modu
            }
        );

        logger.info(`Consumer başlatıldı - Kuyruk: ${QUEUES.MESSAGE_SENDING}`);
    } catch (error) {
        logger.error(`Consumer başlatma hatası: ${error.message}`);
        captureException(error, {
            tags: { component: 'subscriber', operation: 'start_consumer' }
        });
        throw error;
    }
};

module.exports = {
    setSocketIO,
    startConsumer,
    processAutoMessage,
};
