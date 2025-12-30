/**
 * Sohbet Repository
 * Conversation modeli için veritabanı işlemleri
 * İki kullanıcı arasındaki sohbet yönetimi
 */

const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

/**
 * Katılımcıya Göre Sohbetleri Listele
 * Kullanıcının dahil olduğu tüm sohbetleri getirir
 * Son aktiviteye göre sıralı, sayfalama destekli
 */
const findByParticipant = async (userId, pagination = {}) => {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query = { participants: userId };

    const [conversations, total] = await Promise.all([
        Conversation.find(query)
            .populate('participants', 'username email lastSeen')
            .populate('lastMessage')
            .sort({ lastActivity: -1 }) // En son aktif olan önce
            .skip(skip)
            .limit(limit),
        Conversation.countDocuments(query),
    ]);

    return {
        conversations,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
    };
};

/**
 * ID ve Katılımcı ile Sohbet Bul
 * Yetki kontrolü için kullanılır
 * populate parametresi ile katılımcı bilgisi opsiyonel
 */
const findByIdAndParticipant = async (conversationId, userId, populate = true) => {
    let query = Conversation.findOne({
        _id: conversationId,
        participants: userId,
    });

    if (populate) {
        query = query.populate('participants', 'username email lastSeen');
    }

    return query;
};

/**
 * Sohbet Bul veya Oluştur
 * İki kullanıcı arasında zaten sohbet varsa döner
 * Yoksa yeni oluşturur
 */
const findOrCreate = async (participantIds) => {
    // Mevcut sohbeti ara (her iki katılımcı da dahil olmalı)
    let conversation = await Conversation.findOne({
        participants: { $all: participantIds },
    });

    // Yoksa yeni oluştur
    if (!conversation) {
        conversation = await Conversation.create({
            participants: participantIds,
        });
    }

    return conversation;
};

/**
 * Sohbet ve Mesajlarını Sil
 * Önce mesajlar, sonra sohbet silinir
 * Transaction benzeri mantık
 */
const deleteWithMessages = async (conversationId) => {
    // Önce mesajları sil
    await Message.deleteMany({ conversation: conversationId });
    // Sonra sohbeti sil
    return Conversation.findByIdAndDelete(conversationId);
};

/**
 * Son Aktiviteyi Güncelle
 * Yeni mesaj geldiğinde çağrılır
 */
const updateLastActivity = async (conversationId, messageId = null) => {
    const updateData = { lastActivity: new Date() };
    if (messageId) {
        updateData.lastMessage = messageId;
    }

    return Conversation.findByIdAndUpdate(
        conversationId,
        updateData,
        { new: true }
    );
};

module.exports = {
    findByParticipant,
    findByIdAndParticipant,
    findOrCreate,
    deleteWithMessages,
    updateLastActivity,
};
