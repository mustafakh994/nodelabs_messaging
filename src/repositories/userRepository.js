/**
 * Kullanıcı Repository
 * User modeli için veritabanı işlemleri
 * Tüm MongoDB sorguları burada merkezi olarak yönetilir
 */

const User = require('../models/User');

/**
 * Email ile Kullanıcı Bul
 * Giriş işleminde kullanılır
 * Şifre alanı da dahil edilir (karşılaştırma için gerekli)
 */
const findByEmail = async (email) => {
    return User.findOne({ email }).select('+password');
};

/**
 * Email veya Kullanıcı Adı ile Kontrol
 * Kayıt sırasında benzersizlik kontrolü için
 */
const findByEmailOrUsername = async (email, username) => {
    return User.findOne({
        $or: [{ email }, { username }],
    });
};

/**
 * ID ile Kullanıcı Bul
 * Şifre hariç bilgileri döner
 */
const findById = async (id) => {
    return User.findById(id).select('-password');
};

/**
 * Belirli Kullanıcı Hariç Tümünü Listele
 * Kullanıcı listesi için (kendisi hariç)
 * Sayfalama destekli
 */
const findAllExcept = async (excludeUserId, pagination = {}) => {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    const query = {
        _id: { $ne: excludeUserId },
        isActive: true,
    };

    const [users, total] = await Promise.all([
        User.find(query)
            .select('-password')
            .sort({ username: 1 })
            .skip(skip)
            .limit(limit),
        User.countDocuments(query),
    ]);

    return {
        users,
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
    };
};

/**
 * Tüm Aktif Kullanıcı ID'lerini Getir
 * Cron job'lar için kullanılır
 */
const findAllActiveIds = async () => {
    return User.find({ isActive: true }).select('_id');
};

/**
 * Yeni Kullanıcı Oluştur
 * Şifre otomatik olarak hashlenir (model pre-save hook)
 */
const create = async (userData) => {
    const user = new User(userData);
    return user.save();
};

/**
 * Kullanıcıyı Kaydet (Güncelleme)
 * lastSeen gibi alanları güncellemek için
 */
const save = async (user) => {
    return user.save();
};

/**
 * Kullanıcı Aktifliğini Güncelle
 * Hesap aktivasyon/deaktivasyon için
 */
const updateActiveStatus = async (userId, isActive) => {
    return User.findByIdAndUpdate(
        userId,
        { isActive },
        { new: true }
    ).select('-password');
};

module.exports = {
    findByEmail,
    findByEmailOrUsername,
    findById,
    findAllExcept,
    findAllActiveIds,
    create,
    save,
    updateActiveStatus,
};
