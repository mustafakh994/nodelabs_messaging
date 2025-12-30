/**
 * Sohbet Controller
 * Sohbet oluşturma, listeleme ve silme işlemlerini yönetir
 * İki kullanıcı arasındaki özel mesajlaşma için sohbetler oluşturulur
 */

const conversationService = require('../../services/conversationService');
const logger = require('../../utils/logger');

/**
 * Sohbetleri Listele
 * Kullanıcının dahil olduğu tüm sohbetleri getirir
 * Son mesaj ve diğer katılımcı bilgisi ile birlikte döner
 */
const getConversations = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        // Service'den sohbet listesini al
        const result = await conversationService.getConversations(req.user.id, { page, limit });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error(`Sohbet listeleme hatası: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Sohbetler yüklenirken bir sorun oluştu',
        });
    }
};

/**
 * Sohbet Oluştur veya Getir
 * Belirtilen kullanıcıyla sohbet başlatır
 * Zaten varsa mevcut sohbeti döndürür (tekrar oluşturmaz)
 */
const createOrGetConversation = async (req, res) => {
    try {
        const { participantId } = req.body;

        if (!participantId) {
            return res.status(400).json({
                success: false,
                message: 'Katılımcı ID gerekli',
            });
        }

        // Service üzerinden sohbet oluştur veya getir
        const conversation = await conversationService.createOrGet(req.user.id, participantId);

        res.status(201).json({
            success: true,
            message: 'Sohbet hazır',
            data: { conversation },
        });
    } catch (error) {
        logger.error(`Sohbet oluşturma hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        if (error.status === 400) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Sohbet oluşturulamadı',
        });
    }
};

/**
 * Sohbet Detayı
 * Belirli bir sohbetin bilgilerini getirir
 * Sadece sohbetin katılımcıları erişebilir
 */
const getConversation = async (req, res) => {
    try {
        const { id } = req.params;

        // Service üzerinden sohbeti getir
        const conversation = await conversationService.getConversation(id, req.user.id);

        res.json({
            success: true,
            data: { conversation },
        });
    } catch (error) {
        logger.error(`Sohbet getirme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Sohbet bilgisi alınamadı',
        });
    }
};

/**
 * Sohbeti Sil
 * Sohbeti ve içindeki tüm mesajları kalıcı olarak siler
 * Bu işlem geri alınamaz, dikkatli kullanılmalı
 */
const deleteConversation = async (req, res) => {
    try {
        const { id } = req.params;

        await conversationService.deleteConversation(id, req.user.id);

        res.json({
            success: true,
            message: 'Sohbet ve mesajları silindi',
        });
    } catch (error) {
        logger.error(`Sohbet silme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Sohbet silinemedi',
        });
    }
};

module.exports = {
    getConversations,
    createOrGetConversation,
    getConversation,
    deleteConversation,
};
