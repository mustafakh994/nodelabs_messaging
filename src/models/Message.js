/**
 * Mesaj Modeli (Message)
 * Sohbet mesajlarının yapısını tanımlar
 */

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Conversation',
            required: true,
        },
        sender: {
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
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Verimli sorgulama için indeksler
messageSchema.index({ conversation: 1, createdAt: -1 }); // Sohbet mesajlarını tarihe göre sıralama
messageSchema.index({ sender: 1 }); // Kullanıcının mesajları
messageSchema.index({ conversation: 1, isRead: 1 }); // Okunmamış mesaj sayısı için

// Kaydettikten sonra sohbetin 'son mesaj' ve 'son aktivite' alanlarını güncelle
messageSchema.post('save', async function () {
    const Conversation = mongoose.model('Conversation');
    await Conversation.findByIdAndUpdate(this.conversation, {
        lastMessage: this._id,
        lastActivity: this.createdAt,
    });
});

const Message = mongoose.model('Message', messageSchema);

module.exports = Message;
