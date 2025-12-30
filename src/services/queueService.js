/**
 * Kuyruk Servisi (Queue Service)
 * RabbitMQ'ya mesaj yayınlama işlemleri
 * Producer rolü: Mesajları kuyruğa gönderir
 */

const { getChannel, QUEUES } = require('../config/rabbitmq');
const logger = require('../utils/logger');

/**
 * Otomatik Mesajı Kuyruğa Gönder
 * AutoMessage kaydını RabbitMQ'ya yayınlar
 * Consumer (subscriber) tarafından işlenecek
 */
const publishAutoMessage = async (autoMessage) => {
    try {
        const channel = getChannel();

        // Mesaj verisini hazırla
        const messageData = {
            autoMessageId: autoMessage._id.toString(),
            senderId: autoMessage.sender.toString(),
            receiverId: autoMessage.receiver.toString(),
            content: autoMessage.content,
            scheduledAt: autoMessage.sendDate,
        };

        // Kuyruğa gönder (dayanıklı mesaj)
        channel.sendToQueue(
            QUEUES.MESSAGE_SENDING,
            Buffer.from(JSON.stringify(messageData)),
            { persistent: true } // RabbitMQ yeniden başlasa bile mesaj kaybolmaz
        );

        logger.debug(`Mesaj kuyruğa eklendi: ${autoMessage._id}`);
        return true;
    } catch (error) {
        logger.error(`Kuyruğa gönderme hatası: ${error.message}`);
        return false;
    }
};

/**
 * Genel Mesaj Yayınla
 * Herhangi bir kuyruğa özel mesaj göndermek için
 */
const publishMessage = async (queueName, data) => {
    try {
        const channel = getChannel();

        channel.sendToQueue(
            queueName,
            Buffer.from(JSON.stringify(data)),
            { persistent: true }
        );

        logger.debug(`Mesaj yayınlandı - Kuyruk: ${queueName}`);
        return true;
    } catch (error) {
        logger.error(`Mesaj yayınlama hatası: ${error.message}`);
        return false;
    }
};

module.exports = {
    publishAutoMessage,
    publishMessage,
};
