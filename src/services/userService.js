/**
 * Kullanıcı Servisi
 * Kullanıcı listeleme ve profil görüntüleme iş mantığı
 * Repository katmanını kullanarak veritabanı işlemleri yapar
 */

const { userRepository } = require('../repositories');
const logger = require('../utils/logger');

/**
 * Kullanıcı Listesi
 * Aktif kullanıcıları sayfalı olarak getirir
 * İstekte bulunan kullanıcı listeden çıkarılır (kendini görmesine gerek yok)
 */
const listUsers = async (currentUserId, pagination = {}) => {
    const { page = 1, limit = 20 } = pagination;

    try {
        const result = await userRepository.findAllExcept(currentUserId, { page, limit });

        return {
            users: result.users,
            pagination: {
                page: result.page,
                limit: result.limit,
                total: result.total,
                pages: result.pages,
            },
        };
    } catch (error) {
        logger.error(`Kullanıcı listesi hatası: ${error.message}`);
        throw error;
    }
};

/**
 * Kullanıcı Detayını Getir
 * ID ile kullanıcı profilini döner
 * Hassas bilgiler (şifre) filtrelenir
 */
const getUserById = async (userId) => {
    try {
        const user = await userRepository.findById(userId);
        return user;
    } catch (error) {
        // Geçersiz ID formatı
        if (error.name === 'CastError') {
            const castError = new Error('Geçersiz kullanıcı ID formatı');
            castError.status = 400;
            throw castError;
        }
        logger.error(`Kullanıcı getirme hatası: ${error.message}`);
        throw error;
    }
};

module.exports = {
    listUsers,
    getUserById,
};
