/**
 * Kimlik Doğrulama Servisi
 * Kullanıcı kayıt, giriş ve token yönetimi iş mantığı
 * Repository katmanını kullanarak veritabanı işlemlerini gerçekleştirir
 */

const jwt = require('jsonwebtoken');
const { userRepository } = require('../repositories');
const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');

// Token süreleri - çevre değişkenlerinden veya varsayılan değerler
const ACCESS_TOKEN_EXPIRES = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

/**
 * Access Token Oluştur
 * Kısa süreli, API erişimi için kullanılır
 * Kullanıcı bilgilerini içeren JWT token döner
 */
const generateAccessToken = (user) => {
    return jwt.sign(
        {
            userId: user._id,
            email: user.email,
            username: user.username,
        },
        process.env.JWT_SECRET,
        { expiresIn: ACCESS_TOKEN_EXPIRES }
    );
};

/**
 * Refresh Token Oluştur
 * Uzun süreli, access token yenilemek için kullanılır
 * Sadece kullanıcı ID içerir, güvenlik için
 */
const generateRefreshToken = (user) => {
    return jwt.sign(
        { userId: user._id },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: REFRESH_TOKEN_EXPIRES }
    );
};

/**
 * Refresh Token Kaydet
 * Redis'e kullanıcının refresh token'ını saklar
 * Her kullanıcının tek aktif oturumu olur
 */
const saveRefreshToken = async (userId, refreshToken) => {
    const redis = getRedisClient();
    // 7 gün (saniye cinsinden)
    await redis.set(`refresh:${userId}`, refreshToken, 'EX', 7 * 24 * 60 * 60);
};

/**
 * Refresh Token Getir
 * Redis'ten kullanıcının kayıtlı refresh token'ını alır
 */
const getRefreshToken = async (userId) => {
    const redis = getRedisClient();
    return redis.get(`refresh:${userId}`);
};

/**
 * Refresh Token Sil
 * Çıkış yapılırken veya token iptal edilirken kullanılır
 */
const deleteRefreshToken = async (userId) => {
    const redis = getRedisClient();
    await redis.del(`refresh:${userId}`);
};

/**
 * Token Kara Listeye Al
 * Çıkış yapılan token'ların tekrar kullanılmasını engeller
 * Token süresi dolana kadar kara listede tutulur
 */
const blacklistToken = async (token) => {
    try {
        const decoded = jwt.decode(token);
        if (!decoded) return;

        const redis = getRedisClient();
        // Token süresine kadar kara listede tut
        const ttl = decoded.exp - Math.floor(Date.now() / 1000);
        if (ttl > 0) {
            await redis.set(`blacklist:${token}`, '1', 'EX', ttl);
        }
    } catch (error) {
        logger.error(`Token kara listeye alınamadı: ${error.message}`);
    }
};

/**
 * Token Kara Listede Mi?
 * Gelen token'ın daha önce iptal edilip edilmediğini kontrol eder
 */
const isTokenBlacklisted = async (token) => {
    const redis = getRedisClient();
    const result = await redis.get(`blacklist:${token}`);
    return result !== null;
};

/**
 * Yeni Kullanıcı Kaydı
 * Email ve kullanıcı adı benzersiz olmalı
 * Başarılı kayıtta token çifti döner
 */
const register = async (username, email, password) => {
    // Email veya kullanıcı adı kullanımda mı kontrol et
    const existingUser = await userRepository.findByEmailOrUsername(email, username);

    if (existingUser) {
        const error = new Error(
            existingUser.email === email
                ? 'Bu email adresi zaten kullanılıyor'
                : 'Bu kullanıcı adı zaten alınmış'
        );
        error.status = 400;
        throw error;
    }

    // Yeni kullanıcı oluştur
    const user = await userRepository.create({ username, email, password });

    // Token'ları oluştur
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Refresh token'ı Redis'e kaydet
    await saveRefreshToken(user._id, refreshToken);

    logger.info(`Yeni kullanıcı kaydedildi: ${email}`);

    return {
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
        },
        accessToken,
        refreshToken,
    };
};

/**
 * Kullanıcı Girişi
 * Email ve şifre doğrulaması yapar
 * Başarılı girişte token çifti ve kullanıcı bilgisi döner
 */
const login = async (email, password) => {
    // Kullanıcıyı email ile bul
    const user = await userRepository.findByEmail(email);

    if (!user) {
        const error = new Error('Geçersiz email veya şifre');
        error.status = 401;
        throw error;
    }

    // Hesap aktif mi?
    if (!user.isActive) {
        const error = new Error('Hesabınız devre dışı bırakılmış');
        error.status = 401;
        throw error;
    }

    // Şifre doğru mu?
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
        const error = new Error('Geçersiz email veya şifre');
        error.status = 401;
        throw error;
    }

    // Son görülme zamanını güncelle
    user.lastSeen = new Date();
    await userRepository.save(user);

    // Token'ları oluştur
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Refresh token'ı kaydet
    await saveRefreshToken(user._id, refreshToken);

    logger.info(`Kullanıcı giriş yaptı: ${email}`);

    return {
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
            lastSeen: user.lastSeen,
        },
        accessToken,
        refreshToken,
    };
};

/**
 * Access Token Yenile
 * Geçerli refresh token ile yeni access token alınır
 * Refresh token eşleşmiyorsa hata fırlatır
 */
const refreshAccessToken = async (refreshToken) => {
    // Token'ı doğrula
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    // Redis'teki token ile eşleşiyor mu?
    const storedToken = await getRefreshToken(decoded.userId);
    if (storedToken !== refreshToken) {
        throw new Error('Geçersiz refresh token');
    }

    // Kullanıcıyı bul
    const user = await userRepository.findById(decoded.userId);
    if (!user) {
        throw new Error('Kullanıcı bulunamadı');
    }

    // Yeni access token oluştur
    const newAccessToken = generateAccessToken(user);

    return {
        accessToken: newAccessToken,
        user: {
            id: user._id,
            username: user.username,
            email: user.email,
        },
    };
};

/**
 * Kullanıcı Profilini Getir
 * ID ile kullanıcı bilgilerini döner
 * Hassas bilgiler (şifre) çıkarılır
 */
const getProfile = async (userId) => {
    const user = await userRepository.findById(userId);

    if (!user) {
        const error = new Error('Kullanıcı bulunamadı');
        error.status = 404;
        throw error;
    }

    return {
        id: user._id,
        username: user.username,
        email: user.email,
        isActive: user.isActive,
        lastSeen: user.lastSeen,
        createdAt: user.createdAt,
    };
};

module.exports = {
    generateAccessToken,
    generateRefreshToken,
    saveRefreshToken,
    getRefreshToken,
    deleteRefreshToken,
    blacklistToken,
    isTokenBlacklisted,
    register,
    login,
    refreshAccessToken,
    getProfile,
};
