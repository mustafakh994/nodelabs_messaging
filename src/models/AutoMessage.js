/**
 * Otomatik Mesaj Modeli (AutoMessage)
 * Zamanlanmış mesajların kuyruğa alınmadan önceki hali
 */

const mongoose = require('mongoose');

const autoMessageSchema = new mongoose.Schema(
    {
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        content: {
            type: String,
            required: [true, 'Mesaj içeriği boş olamaz'],
            trim: true,
            maxlength: [5000, 'Mesaj 5000 karakteri geçemez'],
        },
        sendDate: {
            type: Date,
            required: true, // Gönderilmesi planlanan zaman
        },
        isQueued: {
            type: Boolean,
            default: false, // RabbitMQ kuyruğuna alındı mı?
        },
        queuedAt: {
            type: Date,
            default: null,
        },
        isSent: {
            type: Boolean,
            default: false, // Alıcıya iletildi mi?
        },
        sentAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Cron job sorguları için indeksler
autoMessageSchema.index({ sendDate: 1, isQueued: 1 });
autoMessageSchema.index({ isQueued: 1, isSent: 1 });
autoMessageSchema.index({ sender: 1 });
autoMessageSchema.index({ receiver: 1 });

const AutoMessage = mongoose.model('AutoMessage', autoMessageSchema);

module.exports = AutoMessage;
