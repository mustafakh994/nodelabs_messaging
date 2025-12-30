/**
 * Mesaj Repository
 * Message modeli için veritabanı işlemleri
 * CRUD ve özel sorgular merkezi olarak yönetilir
 */

const Message = require('../models/Message');

/**
 * Sohbetteki Mesajları Getir
 * Sayfalama ve sıralama destekli
 * Gönderen bilgisi populate edilir
 */
const findByConversation = async (conversationId, pagination = {}) => {
    const { page = 1, limit = 50 } = pagination;
    const skip = (page - 1) * limit;

    const query = { conversation: conversationId };

    const [messages, total] = await Promise.all([
        Message.find(query)
            .populate('sender', 'username email')
            .sort({ createdAt: -1 }) // En yeni mesajlar önce
            .skip(skip)
            .limit(limit),
        Message.countDocuments(query),
    ]);

    return {
        messages: messages.reverse(), // Kronolojik sıra için tersine çevir
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
    };
};

/**
 * Yeni Mesaj Oluştur
 * Gönderen bilgisi otomatik populate edilir
 */
const create = async (messageData) => {
    const message = await Message.create(messageData);
    return message.populate('sender', 'username email');
};

/**
 * Mesajları Okundu İşaretle
 * Belirli sohbette, belirli kullanıcı hariç tüm mesajları işaretler
 * (Kendi mesajlarını okunmamış olarak bırakmak için)
 */
const markAsRead = async (conversationId, userId) => {
    return Message.updateMany(
        {
            conversation: conversationId,
            sender: { $ne: userId }, // Kendi mesajları hariç
            isRead: false,
        },
        { isRead: true }
    );
};

/**
 * ID ve Gönderen ile Mesaj Bul
 * Güncelleme/silme yetkisi kontrolü için
 */
const findByIdAndSender = async (messageId, senderId) => {
    return Message.findOne({
        _id: messageId,
        sender: senderId,
    });
};

/**
 * Mesaj Güncelle
 * İçerik değişikliği ve güncelleme zamanı
 */
const update = async (messageId, updateData) => {
    return Message.findByIdAndUpdate(
        messageId,
        { ...updateData, updatedAt: new Date() },
        { new: true }
    ).populate('sender', 'username email');
};

/**
 * Mesaj Sil
 * Kalıcı silme işlemi
 */
const deleteById = async (messageId) => {
    return Message.findByIdAndDelete(messageId);
};

/**
 * Sohbetteki Tüm Mesajları Sil
 * Sohbet silindiğinde çağrılır
 */
const deleteByConversation = async (conversationId) => {
    return Message.deleteMany({ conversation: conversationId });
};

/**
 * Son Mesajı Getir
 * Sohbet listesinde önizleme için
 */
const getLastMessage = async (conversationId) => {
    return Message.findOne({ conversation: conversationId })
        .populate('sender', 'username')
        .sort({ createdAt: -1 });
};

module.exports = {
    findByConversation,
    create,
    markAsRead,
    findByIdAndSender,
    update,
    deleteById,
    deleteByConversation,
    getLastMessage,
};
