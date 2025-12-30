/**
 * Validasyon Middleware
 * Joi şemaları ile gelen verileri doğrular
 * Geçersiz veri geldiğinde anlaşılır hata mesajları döner
 */

const logger = require('../../utils/logger');

/**
 * Validasyon Middleware Factory
 * Verilen Joi şemasına göre request verilerini kontrol eder
 * Body, params ve query parametreleri ayrı ayrı doğrulanabilir
 */
const validate = (schema) => {
    return (req, res, next) => {
        // Doğrulanacak veri kaynaklarını birleştir
        const dataToValidate = {
            body: req.body,
            params: req.params,
            query: req.query,
        };

        // Joi ile validasyon yap
        const { error, value } = schema.validate(dataToValidate, {
            abortEarly: false, // Tüm hataları topla
            stripUnknown: true, // Bilinmeyen alanları kaldır
        });

        if (error) {
            // Hata detaylarını okunaklı formata çevir
            const errorMessages = error.details.map((detail) => ({
                field: detail.path.join('.'),
                message: detail.message.replace(/"/g, ''),
            }));

            logger.debug(`Validasyon hatası: ${JSON.stringify(errorMessages)}`);

            return res.status(400).json({
                success: false,
                message: 'Geçersiz veri gönderildi',
                errors: errorMessages,
            });
        }

        // Doğrulanmış değerleri request'e aktar
        req.body = value.body || req.body;
        req.params = value.params || req.params;
        req.query = value.query || req.query;

        next();
    };
};

module.exports = { validate };
