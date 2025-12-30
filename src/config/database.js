/**
 * Veritabanı Yapılandırması
 * MongoDB bağlantı ayarları ve olay dinleyicileri
 */

const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Veritabanına Bağlan
 * Mongoose kullanarak MongoDB bağlantısını kurar
 * Bağlantı olaylarını (hata, kopma) dinler ve loglar
 */
const connectDatabase = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      // Mongoose 6+ varsayılan olarak yeni URL parser ve topology kullanır
      // Ekstra ayar yapmaya gerek yoktur
    });

    logger.info(`MongoDB Bağlandı: ${conn.connection.host}`);

    // Bağlantı olaylarını dinle
    mongoose.connection.on('error', (err) => {
      logger.error(`MongoDB bağlantı hatası: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB bağlantısı koptu. Yeniden bağlanmaya çalışılıyor...');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB yeniden bağlandı');
    });

    return conn;
  } catch (error) {
    logger.error(`MongoDB bağlantısı başarısız: ${error.message}`);
    process.exit(1); // Kritik hata, uygulamayı durdur
  }
};

module.exports = { connectDatabase, mongoose };
