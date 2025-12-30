/**
 * Mesaj Planlama Görevi
 * Her gece 02:00'de çalışır
 * Aktif kullanıcıları eşleştirip otomatik mesaj planlar
 */

const { userRepository, autoMessageRepository } = require('../repositories');
const logger = require('../utils/logger');

// Rastgele mesaj şablonları
const MESSAGE_TEMPLATES = [
    "Selam! Nasılsın?",
    "Merhaba! Umarım günün güzel geçiyordur!",
    "Hey! Uzun zamandır konuşmadık!",
    "Sadece merhaba demek istedim!",
    "Çevrimiçi olduğunu gördüm, selam!",
    "Ne var ne yok? Yeni bir şey var mı?",
    "Umarım her şey yolundadır!",
    "Hızlıca bir merhaba bırakıyorum!",
    "Merhaba! Nasıl gidiyor?",
    "Hey! Senden ne haber?",
];

/**
 * Fisher-Yates Karıştırma Algoritması
 * Diziyi rastgele sıralar
 */
const shuffleArray = (array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
};

/**
 * Rastgele Mesaj İçeriği Seç
 */
const getRandomMessage = () => {
    return MESSAGE_TEMPLATES[Math.floor(Math.random() * MESSAGE_TEMPLATES.length)];
};

/**
 * Rastgele Gönderim Zamanı Belirle
 * Sonraki 24 saat içinde rastgele bir zaman
 */
const getRandomSendDate = () => {
    const now = new Date();
    // TEST İÇİN: Hemen (1 dakika içinde) gönderilecek şekilde ayarla
    return new Date(now.getTime() + 1000); // 1 saniye sonra
};

/**
 * Mesaj Planlama Görevi
 * Aktif kullanıcıları çift çift eşleştirir
 * Her çift için rastgele zamanlı mesaj planlar
 */
const runMessagePlanningJob = async () => {
    try {
        logger.info('Mesaj Planlama Görevi başlatılıyor...');

        // Tüm aktif kullanıcıları getir
        const users = await userRepository.findAllActiveIds();

        if (users.length < 2) {
            logger.info('Eşleştirme için yeterli kullanıcı yok. Görev atlanıyor.');
            return { paired: 0, skipped: 'Yeterli kullanıcı yok' };
        }

        // Kullanıcıları karıştır
        const shuffledUsers = shuffleArray(users);

        // Çiftler oluştur
        const pairs = [];
        for (let i = 0; i < shuffledUsers.length - 1; i += 2) {
            pairs.push({
                sender: shuffledUsers[i]._id,
                receiver: shuffledUsers[i + 1]._id,
            });
        }

        // AutoMessage kayıtları oluştur
        const autoMessages = pairs.map((pair) => ({
            sender: pair.sender,
            receiver: pair.receiver,
            content: getRandomMessage(),
            sendDate: getRandomSendDate(),
            isQueued: false,
            isSent: false,
        }));

        // Toplu kayıt
        const result = await autoMessageRepository.bulkCreate(autoMessages);

        logger.info(`Mesaj Planlama Görevi tamamlandı. ${result.length} mesaj planlandı.`);
        return { paired: result.length, created: result.length };
    } catch (error) {
        logger.error(`Mesaj Planlama Görevi başarısız: ${error.message}`);
        throw error;
    }
};

module.exports = { runMessagePlanningJob };
