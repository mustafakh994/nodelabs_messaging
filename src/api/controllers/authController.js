/**
 * Kimlik Doğrulama Controller
 * Kullanıcı kayıt, giriş, token yenileme ve çıkış işlemlerini yönetir
 * Thin controller: HTTP işlemleri burada, iş mantığı authService'de
 */

const authService = require('../../services/authService');
const logger = require('../../utils/logger');

/**
 * Yeni Kullanıcı Kaydı
 * Kullanıcı adı, email ve şifre ile yeni hesap oluşturur
 * Başarılı kayıt sonrası otomatik token döner
 */
const register = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Service üzerinden kayıt işlemi
        const result = await authService.register(username, email, password);

        res.status(201).json({
            success: true,
            message: 'Hesabınız başarıyla oluşturuldu',
            data: result,
        });
    } catch (error) {
        logger.error(`Kayıt hatası: ${error.message}`);

        // Business logic hatası (kullanıcı zaten var vs.)
        if (error.status === 400) {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        // MongoDB duplicate key hatası
        if (error.code === 11000) {
            return res.status(400).json({
                success: false,
                message: 'Bu email adresi zaten kullanılıyor',
            });
        }

        // Mongoose validation hatası
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: Object.values(error.errors).map((e) => e.message).join(', '),
            });
        }

        res.status(500).json({
            success: false,
            message: 'Kayıt işlemi sırasında bir hata oluştu',
        });
    }
};

/**
 * Kullanıcı Girişi
 * Email ve şifre ile kimlik doğrulama yapar
 * Başarılı giriş sonrası access ve refresh token döner
 */
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Service üzerinden giriş kontrolü
        const result = await authService.login(email, password);

        res.json({
            success: true,
            message: 'Giriş başarılı, hoş geldiniz!',
            data: result,
        });
    } catch (error) {
        logger.error(`Giriş hatası: ${error.message}`);

        // Geçersiz kimlik bilgileri
        if (error.status === 401) {
            return res.status(401).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Giriş yapılırken bir sorun oluştu',
        });
    }
};

/**
 * Token Yenileme
 * Süresi dolan access token'ı refresh token ile yeniler
 * Access token süresi dolduğunda bu endpoint kullanılır
 */
const refresh = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({
                success: false,
                message: 'Refresh token gerekli',
            });
        }

        // Service üzerinden token yenile
        const result = await authService.refreshAccessToken(refreshToken);

        res.json({
            success: true,
            message: 'Token başarıyla yenilendi',
            data: {
                accessToken: result.accessToken,
                user: result.user,
            },
        });
    } catch (error) {
        logger.error(`Token yenileme hatası: ${error.message}`);
        res.status(401).json({
            success: false,
            message: 'Geçersiz veya süresi dolmuş refresh token',
        });
    }
};

/**
 * Çıkış Yapma
 * Kullanıcının oturumunu sonlandırır
 * Refresh token silinir ve access token kara listeye alınır
 */
const logout = async (req, res) => {
    try {
        const userId = req.user.id;
        const authHeader = req.headers.authorization;
        const token = authHeader?.split(' ')[1];

        // Redis'ten refresh token'ı sil
        await authService.deleteRefreshToken(userId);

        // Mevcut access token'ı kara listeye al
        if (token) {
            await authService.blacklistToken(token);
        }

        logger.info(`Kullanıcı çıkış yaptı: ${req.user.email}`);

        res.json({
            success: true,
            message: 'Güvenli bir şekilde çıkış yaptınız',
        });
    } catch (error) {
        logger.error(`Çıkış hatası: ${error.message}`);
        res.status(500).json({
            success: false,
            message: 'Çıkış yapılırken bir sorun oluştu',
        });
    }
};

/**
 * Kullanıcı Profili
 * Giriş yapmış kullanıcının kendi bilgilerini getirir
 * Token doğrulaması middleware'de yapılır
 */
const me = async (req, res) => {
    try {
        // Service üzerinden profil bilgisini al
        const user = await authService.getProfile(req.user.id);

        res.json({
            success: true,
            data: { user },
        });
    } catch (error) {
        logger.error(`Profil getirme hatası: ${error.message}`);

        if (error.status === 404) {
            return res.status(404).json({
                success: false,
                message: error.message,
            });
        }

        res.status(500).json({
            success: false,
            message: 'Profil bilgisi alınamadı',
        });
    }
};

module.exports = {
    register,
    login,
    refresh,
    logout,
    me,
};
