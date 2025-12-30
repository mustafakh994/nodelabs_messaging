/**
 * Mesaj Servisi
 * Mesaj CRUD işlemleri ve arama iş mantığı
 * Repository ve searchService katmanlarını kullanır
 */

const { messageRepository, conversationRepository } = require('../repositories');
const searchService = require('./searchService');
const logger = require('../utils/logger');

/**
 * Sohbetteki Mesajları Getir
 * Sayfalama destekli mesaj listesi döner
 * Okunmamış mesajlar otomatik "okundu" işaretlenir
 */
const getMessages = async (conversationId, userId, pagination = {}) => {
    const { page = 1, limit = 50 } = pagination;

    // Kullanıcının bu sohbete erişim yetkisi var mı?
    const conversation = await conversationRepository.findByIdAndParticipant(conversationId, userId);
    if (!conversation) {
        const error = new Error('Sohbet bulunamadı veya erişim yetkiniz yok');
        error.status = 404;
        throw error;
    }

    // Mesajları getir
    const result = await messageRepository.findByConversation(conversationId, { page, limit });

    // Okunmamış mesajları "okundu" işaretle
    await messageRepository.markAsRead(conversationId, userId);

    return {
        messages: result.messages,
        pagination: {
            page: result.page,
            limit: result.limit,
            total: result.total,
            pages: result.pages,
        },
    };
};

/**
 * Yeni Mesaj Gönder
 * Mesajı veritabanına kaydeder ve ElasticSearch'e indeksler
 * ES'e indeksleme başarısız olsa bile mesaj gönderilir
 */
const sendMessage = async (conversationId, senderId, content) => {
    // Sohbet var mı ve kullanıcı katılımcı mı?
    const conversation = await conversationRepository.findByIdAndParticipant(conversationId, senderId, false);
    if (!conversation) {
        const error = new Error('Sohbet bulunamadı');
        error.status = 404;
        throw error;
    }

    // Mesajı oluştur
    const message = await messageRepository.create({
        conversation: conversationId,
        sender: senderId,
        content,
    });

    // ElasticSearch'e indeksle (arka planda, hata olsa bile devam et)
    searchService.indexMessage(message).catch((err) => {
        logger.warn(`Mesaj indekslenemedi (kritik değil): ${err.message}`);
    });

    logger.debug(`Yeni mesaj gönderildi: ${message._id}`);

    return message;
};

/**
 * Mesajı Güncelle
 * Sadece mesaj sahibi düzenleyebilir
 * İçerik değişikliği kaydedilir
 */
const updateMessage = async (messageId, userId, newContent) => {
    // Mesaj bu kullanıcıya mı ait?
    const message = await messageRepository.findByIdAndSender(messageId, userId);
    if (!message) {
        const error = new Error('Mesaj bulunamadı veya düzenleme yetkiniz yok');
        error.status = 404;
        throw error;
    }

    // İçeriği güncelle
    const updatedMessage = await messageRepository.update(messageId, { content: newContent });

    logger.debug(`Mesaj güncellendi: ${messageId}`);

    return updatedMessage;
};

/**
 * Mesajı Sil
 * Sadece mesaj sahibi silebilir
 * Kalıcı silme işlemi, geri alınamaz
 */
const deleteMessage = async (messageId, userId) => {
    // Mesaj bu kullanıcıya mı ait?
    const message = await messageRepository.findByIdAndSender(messageId, userId);
    if (!message) {
        const error = new Error('Mesaj bulunamadı veya silme yetkiniz yok');
        error.status = 404;
        throw error;
    }

    // Veritabanından sil
    await messageRepository.deleteById(messageId);

    // ElasticSearch'ten de sil (arka planda)
    searchService.deleteMessage(messageId).catch((err) => {
        logger.warn(`Mesaj ES'ten silinemedi: ${err.message}`);
    });

    logger.debug(`Mesaj silindi: ${messageId}`);

    return true;
};

/**
 * Mesaj Ara
 * ElasticSearch üzerinden tam metin araması
 * Fuzzy matching ile yazım hatalarını tolere eder
 */
const search = async (query, pagination = {}) => {
    const { page = 1, limit = 20 } = pagination;

    if (!query || !query.trim()) {
        const error = new Error('Arama sorgusu gerekli');
        error.status = 400;
        throw error;
    }

    // ElasticSearch'te ara
    const result = await searchService.searchMessages(query, page, limit);

    return {
        results: result.hits,
        pagination: {
            page,
            limit,
            total: result.total,
            pages: Math.ceil(result.total / limit),
        },
    };
};

module.exports = {
    getMessages,
    sendMessage,
    updateMessage,
    deleteMessage,
    search,
};
