/**
 * Yardımcı Fonksiyonlar (Helpers)
 * Genel amaçlı, yeniden kullanılabilir araçlar
 */

const crypto = require('crypto');

/**
 * Güvenli Rastgele String Oluştur
 * Token üretimi, dosya isimlendirme vb. için kullanılır
 * 
 * @param {number} length - İstenen karakter uzunluğu
 * @returns {string} - Hex formatında rastgele string
 */
const generateRandomString = (length = 32) => {
    return crypto.randomBytes(length).toString('hex');
};

/**
 * Bekleme Fonksiyonu (Sleep)
 * Belirtilen süre kadar işlemi duraklatır (Promise tabanlı)
 * Test veya retry mekanizmalarında faydalıdır
 * 
 * @param {number} ms - Milisaniye cinsinden süre
 * @returns {Promise}
 */
const sleep = (ms) => {
    return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Tarih Biçimlendirici
 * Tarih objesini okunabilir formata çevirir (TR formatı)
 * 
 * @param {Date} date - Tarih nesnesi
 * @returns {string} - Örn: "29.12.2023 14:30"
 */
const formatDate = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

/**
 * Nesneden Alanları Çıkar
 * Hassas verileri filtrelemek için kullanılır (örn: şifre)
 * 
 * @param {Object} obj - Kaynak nesne
 * @param {Array} keys - Çıkarılacak alan anahtarları
 * @returns {Object} - Temizlenmiş yeni nesne
 */
const omit = (obj, keys) => {
    const newObj = { ...obj };
    keys.forEach((key) => delete newObj[key]);
    return newObj;
};

module.exports = {
    generateRandomString,
    sleep,
    formatDate,
    omit,
};
