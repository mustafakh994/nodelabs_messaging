/**
 * Sohbet Servisi
 * Sohbet oluşturma, listeleme ve silme iş mantığı
 * Redis cache entegrasyonu ile performans optimizasyonu
 */

const { conversationRepository, userRepository } = require('../repositories');
const redisService = require('./redisService');
const logger = require('../utils/logger');

// Cache süresi (1 saat)
const CACHE_TTL = 3600;

/**
 * Kullanıcının Sohbetlerini Getir
 * Sayfalama destekli liste döner
 * Her sohbette "diğer katılımcı" bilgisi eklenir
 */
const getConversations = async (userId, pagination = {}) => {
    try {
        const result = await conversationRepository.findByParticipant(userId, pagination);

        // Sohbetleri işle, diğer katılımcıyı ekle
        const transformedConversations = result.conversations.map((conv) => {
            const convObj = conv.toObject();
            // Kendisi hariç diğer katılımcıyı bul
            convObj.otherParticipant = conv.participants.find(
                (p) => p._id.toString() !== userId
            );
            return convObj;
        });

        return {
            conversations: transformedConversations,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.total,
                pages: result.pages,
            },
        };
    } catch (error) {
        logger.error(`Sohbet listesi hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Sohbet Oluştur veya Mevcut Olanı Getir
 * İki kullanıcı arasında zaten sohbet varsa onu döner
 * Yoksa yeni sohbet oluşturur
 */
const createOrGet = async (userId, participantId) => {
    try {
        // Katılımcı kullanıcı var mı?
        const participant = await userRepository.findById(participantId);
        if (!participant) {
            const error = new Error('Katılımcı kullanıcı bulunamadı');
            error.status = 404;
            throw error;
        }

        // Kendinle sohbet açamazsın
        if (participantId === userId) {
            const error = new Error('Kendinizle sohbet başlatamazsınız');
            error.status = 400;
            throw error;
        }

        // Sohbeti bul veya oluştur
        const conversation = await conversationRepository.findOrCreate([userId, participantId]);
        await conversation.populate('participants', 'username email lastSeen');

        // Yeni/güncel sohbeti cache'le
        await redisService.cacheConversation(conversation._id.toString(), conversation.toObject(), CACHE_TTL);

        logger.info(`Sohbet hazır: ${conversation._id}`);
        return conversation;
    } catch (error) {
        logger.error(`Sohbet oluşturma hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Tek Bir Sohbeti Getir (Cache Destekli)
 * Önce Redis cache'e bakar, yoksa veritabanından çeker
 * Performans için cache kullanımı önerilir
 */
const getConversation = async (conversationId, userId) => {
    try {
        // Önce cache'e bak
        const cached = await redisService.getCachedConversation(conversationId);
        if (cached) {
            // Cache'teki veri için yetki kontrolü
            const isParticipant = cached.participants.some(
                (p) => p._id.toString() === userId || p.toString() === userId
            );
            if (isParticipant) {
                logger.debug(`Cache'ten sohbet getirildi: ${conversationId}`);
                return cached;
            }
        }

        // Cache'te yok veya yetkisiz, veritabanından çek
        const conversation = await conversationRepository.findByIdAndParticipant(conversationId, userId);
        if (!conversation) {
            const error = new Error('Sohbet bulunamadı');
            error.status = 404;
            throw error;
        }

        // Sonucu cache'le
        await redisService.cacheConversation(conversationId, conversation.toObject(), CACHE_TTL);

        return conversation;
    } catch (error) {
        logger.error(`Sohbet getirme hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Sohbeti Sil
 * Sohbet ve tüm mesajları kalıcı olarak silinir
 * Cache de temizlenir
 */
const deleteConversation = async (conversationId, userId) => {
    try {
        // Kullanıcının yetkisi var mı?
        const conversation = await conversationRepository.findByIdAndParticipant(conversationId, userId, false);
        if (!conversation) {
            const error = new Error('Sohbet bulunamadı');
            error.status = 404;
            throw error;
        }

        // Sohbet ve mesajları sil
        await conversationRepository.deleteWithMessages(conversationId);

        // Cache'i temizle
        await redisService.invalidateConversationCache(conversationId);

        logger.info(`Sohbet silindi: ${conversationId}`);
        return true;
    } catch (error) {
        logger.error(`Sohbet silme hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Kullanıcı Sohbetin Katılımcısı mı?
 * Yetkilendirme kontrolü için kullanılır
 * true/false döner
 */
const verifyParticipant = async (conversationId, userId) => {
    const conversation = await conversationRepository.findByIdAndParticipant(conversationId, userId, false);
    return conversation !== null;
};

module.exports = {
    getConversations,
    createOrGet,
    getConversation,
    deleteConversation,
    verifyParticipant,
};
