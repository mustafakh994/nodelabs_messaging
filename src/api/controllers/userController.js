/**
 * Kullanıcı Controller
 * Kullanıcı listeleme ve profil görüntüleme işlemlerini yönetir
 * Sadece HTTP request/response işlemleriyle ilgilenir, iş mantığı service'de
 */

const userService = require('../../services/userService');
const logger = require('../../utils/logger');

/**
 * Kullanıcı Listesi
 * Sistemdeki tüm aktif kullanıcıları sayfalı olarak getirir
 * Mevcut kullanıcı listeden hariç tutulur (kendini görmesine gerek yok)
 */
const listUsers = async (req, res) => {
    try {
        // Sayfalama parametrelerini al veya varsayılanları kullan
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;

        // Service'den kullanıcı listesini al
        const result = await userService.listUsers(req.user.id, { page, limit });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error(`Kullanıcı listesi hatası: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Kullanıcılar getirilirken bir hata oluştu',
        });
    }
};

/**
 * Kullanıcı Detayı
 * Belirli bir kullanıcının profilini getirir
 * ID geçersiz veya kullanıcı bulunamazsa uygun hata döner
 */
const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        // Service üzerinden kullanıcıyı bul
        const user = await userService.getUserById(id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Kullanıcı bulunamadı',
            });
        }

        res.json({
            success: true,
            data: { user },
        });
    } catch (error) {
        logger.error(`Kullanıcı getirme hatası: ${error.message}`);

        // Geçersiz ID formatı kontrolü
        if (error.status === 400) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Kullanıcı bilgisi alınamadı',
        });
    }
};

module.exports = {
    listUsers,
    getUserById,
};
