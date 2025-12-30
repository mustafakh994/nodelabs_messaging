/**
 * Sohbet Modeli (Conversation)
 * İki kullanıcı arasındaki konuşma oturumu
 */

const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
    {
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'User',
                required: true,
            },
        ],
        lastMessage: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Message',
            default: null,
        },
        lastActivity: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: true,
    }
);

// Katılımcılara ve son aktiviteye göre indeksler
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastActivity: -1 });

// Statik metod: İki kullanıcı arasında sohbet bul veya oluştur
conversationSchema.statics.findOrCreate = async function (participants) {
    // ID'leri sırala (tutarlılık için)
    const sortedParticipants = participants.sort((a, b) => a.toString().localeCompare(b.toString()));

    // Mevcut sohbeti ara
    let conversation = await this.findOne({
        participants: { $all: sortedParticipants, $size: sortedParticipants.length },
    });

    // Yoksa oluştur
    if (!conversation) {
        conversation = await this.create({ participants: sortedParticipants });
    }

    return conversation;
};

// Mesajlar için sanal alan (populate gerektiğinde)
conversationSchema.virtual('messages', {
    ref: 'Message',
    localField: '_id',
    foreignField: 'conversation',
});

const Conversation = mongoose.model('Conversation', conversationSchema);

module.exports = Conversation;
