/**
 * Cron Zamanlayıcı
 * Zamanlanmış görevleri yönetir
 * Sentry hata takibi entegrasyonu içerir
 */

const cron = require('node-cron');
const { runMessagePlanningJob } = require('./messagePlanningJob');
const { runQueueWorkerJob } = require('./queueWorkerJob');
const { captureException } = require('../config/sentry');
const logger = require('../utils/logger');

// Saat dilimi (çevre değişkeninden veya varsayılan)
const timezone = process.env.CRON_TIMEZONE || 'Europe/Istanbul';

/**
 * Hata Yönetimi Wrapper
 * Görev çalıştırırken hataları yakalar ve Sentry'ye bildirir
 */
const withErrorHandling = (jobName, jobFn) => {
    return async () => {
        try {
            logger.info(`Görev başlatılıyor: ${jobName}`);
            const result = await jobFn();
            logger.info(`Görev tamamlandı: ${jobName}`, result);
        } catch (error) {
            logger.error(`Görev başarısız: ${jobName} - ${error.message}`);

            // Sentry'ye bildir
            captureException(error, {
                tags: {
                    jobName,
                    type: 'cron_job',
                },
                extra: {
                    timestamp: new Date().toISOString(),
                },
            });
        }
    };
};

/**
 * Cron Görevlerini Başlat
 * Uygulama başladığında çağrılır
 */
const initializeCronJobs = () => {
    logger.info('Cron görevleri başlatılıyor...');

    // Mesaj Planlama - Her gün saat 02:00
    cron.schedule(
        '0 2 * * *',
        withErrorHandling('MesajPlanlama', runMessagePlanningJob),
        { timezone }
    );
    logger.info('Zamanlandı: MesajPlanlama (her gün 02:00)');

    // Kuyruk İşçisi - Her dakika
    cron.schedule(
        '* * * * *',
        withErrorHandling('Kuyrukİşçisi', runQueueWorkerJob),
        { timezone }
    );
    logger.info('Zamanlandı: Kuyrukİşçisi (her dakika)');

    logger.info('Tüm cron görevleri başlatıldı');
};

module.exports = { initializeCronJobs, withErrorHandling };
