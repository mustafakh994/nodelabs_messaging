/**
 * Redis Servisi
 * Çevrimiçi kullanıcı takibi ve sohbet cache işlemleri
 * Redis Sets ve Key-Value yapıları kullanılır
 */

const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');

// Redis key ön ekleri
const ONLINE_USERS_KEY = 'online_users';
const CONVERSATION_CACHE_PREFIX = 'conversation:';
const USER_SOCKET_PREFIX = 'user_socket:';

/**
 * Kullanıcıyı Çevrimiçi Olarak İşaretle
 * Redis Set'e kullanıcı ID'sini ekler
 */
const addOnlineUser = async (userId) => {
    try {
        const redis = getRedisClient();
        await redis.sadd(ONLINE_USERS_KEY, userId);
        logger.debug(`Kullanıcı çevrimiçi: ${userId}`);
    } catch (error) {
        logger.error(`Çevrimiçi ekleme hatası: ${error.message}`);
    }
};

/**
 * Kullanıcıyı Çevrimdışı Olarak İşaretle
 * Redis Set'ten kullanıcı ID'sini çıkarır
 */
const removeOnlineUser = async (userId) => {
    try {
        const redis = getRedisClient();
        await redis.srem(ONLINE_USERS_KEY, userId);
        logger.debug(`Kullanıcı çevrimdışı: ${userId}`);
    } catch (error) {
        logger.error(`Çevrimdışı hatası: ${error.message}`);
    }
};

/**
 * Kullanıcı Çevrimiçi mi?
 * Set üyelik kontrolü yapar
 */
const isUserOnline = async (userId) => {
    try {
        const redis = getRedisClient();
        const result = await redis.sismember(ONLINE_USERS_KEY, userId);
        return result === 1;
    } catch (error) {
        logger.error(`Çevrimiçi sorgu hatası: ${error.message}`);
        return false;
    }
};

/**
 * Tüm Çevrimiçi Kullanıcıları Getir
 * Set'teki tüm üyeleri döner
 */
const getOnlineUsers = async () => {
    try {
        const redis = getRedisClient();
        return redis.smembers(ONLINE_USERS_KEY);
    } catch (error) {
        logger.error(`Çevrimiçi liste hatası: ${error.message}`);
        return [];
    }
};

/**
 * Çevrimiçi Kullanıcı Sayısı
 * Set boyutunu döner
 */
const getOnlineCount = async () => {
    try {
        const redis = getRedisClient();
        return redis.scard(ONLINE_USERS_KEY);
    } catch (error) {
        logger.error(`Çevrimiçi sayı hatası: ${error.message}`);
        return 0;
    }
};

/**
 * Kullanıcı-Socket Eşlemesi Kaydet
 * Belirli bir kullanıcının aktif socket ID'sini saklar
 * 24 saat sonra otomatik silinir
 */
const setUserSocket = async (userId, socketId) => {
    try {
        const redis = getRedisClient();
        await redis.set(`${USER_SOCKET_PREFIX}${userId}`, socketId, 'EX', 86400);
    } catch (error) {
        logger.error(`Socket kayıt hatası: ${error.message}`);
    }
};

/**
 * Kullanıcının Socket ID'sini Getir
 * Mesaj bildirimi göndermek için kullanılır
 */
const getUserSocket = async (userId) => {
    try {
        const redis = getRedisClient();
        return redis.get(`${USER_SOCKET_PREFIX}${userId}`);
    } catch (error) {
        logger.error(`Socket getirme hatası: ${error.message}`);
        return null;
    }
};

/**
 * Socket Eşlemesini Sil
 * Kullanıcı bağlantısı koptuğunda çağrılır
 */
const removeUserSocket = async (userId) => {
    try {
        const redis = getRedisClient();
        await redis.del(`${USER_SOCKET_PREFIX}${userId}`);
    } catch (error) {
        logger.error(`Socket silme hatası: ${error.message}`);
    }
};

/**
 * Sohbeti Cache'le
 * Veritabanı yükünü azaltmak için sohbet verisi Redis'te saklanır
 * TTL ile otomatik süre dolumu
 */
const cacheConversation = async (conversationId, data, ttl = 3600) => {
    try {
        const redis = getRedisClient();
        await redis.set(
            `${CONVERSATION_CACHE_PREFIX}${conversationId}`,
            JSON.stringify(data),
            'EX',
            ttl
        );
    } catch (error) {
        logger.error(`Cache kayıt hatası: ${error.message}`);
    }
};

/**
 * Cache'li Sohbeti Getir
 * Cache'te varsa JSON parse eder, yoksa null döner
 */
const getCachedConversation = async (conversationId) => {
    try {
        const redis = getRedisClient();
        const data = await redis.get(`${CONVERSATION_CACHE_PREFIX}${conversationId}`);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        logger.error(`Cache okuma hatası: ${error.message}`);
        return null;
    }
};

/**
 * Sohbet Cache'ini Geçersiz Kıl
 * Sohbet güncellendiğinde veya silindiğinde çağrılır
 */
const invalidateConversationCache = async (conversationId) => {
    try {
        const redis = getRedisClient();
        await redis.del(`${CONVERSATION_CACHE_PREFIX}${conversationId}`);
    } catch (error) {
        logger.error(`Cache silme hatası: ${error.message}`);
    }
};

module.exports = {
    addOnlineUser,
    removeOnlineUser,
    isUserOnline,
    getOnlineUsers,
    getOnlineCount,
    setUserSocket,
    getUserSocket,
    removeUserSocket,
    cacheConversation,
    getCachedConversation,
    invalidateConversationCache,
};
