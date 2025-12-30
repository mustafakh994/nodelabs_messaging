/**
 * Mesaj Controller
 * Mesaj gönderme, listeleme, güncelleme ve silme işlemlerini yönetir
 * Thin controller prensibi: Sadece HTTP işlemleri, iş mantığı messageService'de
 */

const messageService = require('../../services/messageService');
const logger = require('../../utils/logger');

/**
 * Mesajları Getir
 * Belirli bir sohbetteki mesajları sayfalı olarak listeler
 * Okunmamış mesajlar otomatik olarak "okundu" işaretlenir
 */
const getMessages = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;

        // Service'den mesajları al
        const result = await messageService.getMessages(conversationId, req.user.id, { page, limit });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error(`Mesaj listeleme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Mesajlar yüklenirken bir sorun oluştu',
        });
    }
};

/**
 * Mesaj Gönder
 * Sohbete yeni mesaj ekler ve gerekli bildirimleri tetikler
 * Gönderen kullanıcının sohbette yetkisi olması gerekir
 */
const sendMessage = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { content } = req.body;

        // Boş mesaj kontrolü
        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Mesaj içeriği boş olamaz',
            });
        }

        // Service üzerinden mesaj oluştur
        const message = await messageService.sendMessage(conversationId, req.user.id, content);

        res.status(201).json({
            success: true,
            message: 'Mesaj başarıyla gönderildi',
            data: { message },
        });
    } catch (error) {
        logger.error(`Mesaj gönderme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Mesaj gönderilemedi',
        });
    }
};

/**
 * Mesaj Güncelle
 * Sadece mesajı gönderen kişi içeriği düzenleyebilir
 * Güncelleme tarihi otomatik olarak kaydedilir
 */
const updateMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { content } = req.body;

        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Yeni mesaj içeriği boş olamaz',
            });
        }

        // Service üzerinden güncelle
        const message = await messageService.updateMessage(messageId, req.user.id, content);

        res.json({
            success: true,
            message: 'Mesaj güncellendi',
            data: { message },
        });
    } catch (error) {
        logger.error(`Mesaj güncelleme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Mesaj güncellenemedi',
        });
    }
};

/**
 * Mesaj Sil
 * Sadece mesajı gönderen kişi silebilir
 * Silinen mesaj geri alınamaz
 */
const deleteMessage = async (req, res) => {
    try {
        const { messageId } = req.params;

        await messageService.deleteMessage(messageId, req.user.id);

        res.json({
            success: true,
            message: 'Mesaj silindi',
        });
    } catch (error) {
        logger.error(`Mesaj silme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Mesaj silinemedi',
        });
    }
};

/**
 * Mesaj Ara
 * ElasticSearch üzerinden tam metin araması yapar
 * Fuzzy matching sayesinde yazım hataları tolere edilir
 */
const searchMessages = async (req, res) => {
    try {
        const { q } = req.query;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        if (!q || !q.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Arama sorgusu gerekli',
            });
        }

        // Service üzerinden ara
        const result = await messageService.search(q, { page, limit });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error(`Mesaj arama hatası: ${error.message}`);

        res.status(500).json({
            success: false,
            message: 'Arama yapılırken bir hata oluştu',
        });
    }
};

module.exports = {
    getMessages,
    sendMessage,
    updateMessage,
    deleteMessage,
    searchMessages,
};
