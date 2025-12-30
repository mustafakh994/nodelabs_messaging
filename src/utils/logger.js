/**
 * Logger (Günlükleme) Aracı
 * Winston kütüphanesi ile yapılandırılmış log yönetimi
 * Geliştirme ortamında konsol, üretimde dosya loglaması
 */

const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Log formatı tanımı
const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }), // Hata yığınını dahil et
    winston.format.printf(({ timestamp, level, message, stack }) => {
        // Log çıktısının şablonu
        return stack
            ? `${timestamp} [${level.toUpperCase()}]: ${message}\n${stack}`
            : `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
);

// Logger örneğini oluştur
const logger = winston.createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: logFormat,
    transports: [
        // Konsol çıktısı (Renkli ve formatlı)
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                logFormat
            ),
        }),
        // Hata dosyası (Sadece 'error' seviyesi)
        new winston.transports.File({
            filename: path.join(process.cwd(), 'logs', 'error.log'),
            level: 'error',
            maxsize: 5242880, // 5MB limit
            maxFiles: 5,
        }),
        // Genel log dosyası (Tüm loglar)
        new winston.transports.File({
            filename: path.join(process.cwd(), 'logs', 'combined.log'),
            maxsize: 5242880, // 5MB limit
            maxFiles: 5,
        }),
    ],
});

// Logs klasörü yoksa oluştur
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

module.exports = logger;
