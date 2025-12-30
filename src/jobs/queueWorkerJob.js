/**
 * Kuyruk İşçisi Görevi
 * Her dakika çalışır
 * Bekleyen otomatik mesajları bulur ve RabbitMQ'ya gönderir
 */

const { autoMessageRepository } = require('../repositories');
const { publishAutoMessage } = require('../services/queueService');
const logger = require('../utils/logger');

/**
 * Kuyruk İşçisi
 * Gönderilme zamanı gelmiş mesajları bulur
 * Her birini RabbitMQ kuyruğuna ekler
 */
const runQueueWorkerJob = async () => {
    try {
        logger.debug('Kuyruk İşçisi çalışıyor...');

        // Bekleyen mesajları bul (en fazla 100 tane)
        const pendingMessages = await autoMessageRepository.findPending(100);

        if (pendingMessages.length === 0) {
            logger.debug('Kuyruğa eklenecek bekleyen mesaj yok.');
            return { queued: 0 };
        }

        let queuedCount = 0;

        // Her mesajı kuyruğa ekle
        for (const autoMessage of pendingMessages) {
            try {
                // RabbitMQ'ya gönder
                const published = await publishAutoMessage(autoMessage);

                if (published) {
                    // Durumu "kuyruğa alındı" olarak güncelle
                    await autoMessageRepository.markAsQueued(autoMessage._id);
                    queuedCount++;
                }
            } catch (error) {
                logger.error(`Mesaj kuyruğa eklenemedi ${autoMessage._id}: ${error.message}`);
                // Hatayı yut, diğer mesajlara devam et
            }
        }

        logger.info(`Kuyruk İşçisi tamamlandı. ${queuedCount} mesaj kuyruğa eklendi.`);
        return { queued: queuedCount };
    } catch (error) {
        logger.error(`Kuyruk İşçisi başarısız: ${error.message}`);
        throw error;
    }
};

module.exports = { runQueueWorkerJob };
