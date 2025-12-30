/**
 * Otomatik Mesaj Repository
 * AutoMessage modeli için veritabanı işlemleri
 * Zamanlanmış mesaj sistemi için kullanılır
 */

const AutoMessage = require('../models/AutoMessage');

/**
 * Bekleyen Mesajları Getir
 * Gönderilme zamanı gelmiş ama henüz kuyruğa eklenmemiş mesajlar
 * Limit ile performans kontrolü
 */
const findPending = async (limit = 100) => {
    return AutoMessage.find({
        sendDate: { $lte: new Date() }, // Zamanı gelmiş
        isQueued: false, // Henüz kuyruğa eklenmemiş
        isSent: false, // Henüz gönderilmemiş
    })
        .sort({ sendDate: 1 }) // En eski önce
        .limit(limit);
};

/**
 * Mesajı Kuyruğa Alındı Olarak İşaretle
 * Queue worker tarafından çağrılır
 */
const markAsQueued = async (autoMessageId) => {
    return AutoMessage.findByIdAndUpdate(
        autoMessageId,
        { isQueued: true, queuedAt: new Date() },
        { new: true }
    );
};

/**
 * Mesajı Gönderildi Olarak İşaretle
 * Consumer (subscriber) tarafından çağrılır
 */
const markAsSent = async (autoMessageId) => {
    return AutoMessage.findByIdAndUpdate(
        autoMessageId,
        { isSent: true, sentAt: new Date() },
        { new: true }
    );
};

/**
 * Toplu Otomatik Mesaj Oluştur
 * Gece işi (nightly job) tarafından çağrılır
 * Birden fazla mesajı tek seferde ekler
 */
const bulkCreate = async (autoMessages) => {
    return AutoMessage.insertMany(autoMessages);
};

/**
 * ID ile Otomatik Mesaj Bul
 */
const findById = async (id) => {
    return AutoMessage.findById(id);
};

/**
 * Kullanıcının Bekleyen Mesajlarını Getir
 * Hata ayıklama ve izleme için
 */
const findByUser = async (userId, options = {}) => {
    const { sent = false, limit = 50 } = options;

    return AutoMessage.find({
        $or: [{ sender: userId }, { receiver: userId }],
        isSent: sent,
    })
        .sort({ sendDate: -1 })
        .limit(limit);
};

module.exports = {
    findPending,
    markAsQueued,
    markAsSent,
    bulkCreate,
    findById,
    findByUser,
};
