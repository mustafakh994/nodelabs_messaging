/**
 * Cluster Sunucusu
 * Node.js cluster modülü ile çoklu işlem (multi-process) mimarisi
 * Master süreci cron işlerini, Worker süreçleri HTTP isteklerini yönetir
 */

const cluster = require('cluster');
const os = require('os');
const http = require('http');
const { Server } = require('socket.io');

const logger = require('./utils/logger');

// İşçi sayısı (Varsayılan: CPU çekirdek sayısı)
const numWorkers = parseInt(process.env.CLUSTER_WORKERS) || os.cpus().length;

if (cluster.isPrimary) {
    // ========== MASTER SÜRECİ ==========
    logger.info(`Master süreç ${process.pid} çalışıyor`);
    logger.info(`${numWorkers} işçi çatallanıyor (forking)...`);

    // İşçileri oluştur
    for (let i = 0; i < numWorkers; i++) {
        cluster.fork();
    }

    // İşçi öldüğünde yeniden başlat
    cluster.on('exit', (worker, code, signal) => {
        logger.warn(`İşçi ${worker.process.pid} öldü (kod: ${code}, sinyal: ${signal})`);
        logger.info('Yeni bir işçi başlatılıyor...');
        cluster.fork();
    });

    // İşçi çevrimiçi olduğunda
    cluster.on('online', (worker) => {
        logger.info(`İşçi ${worker.process.pid} çevrimiçi`);
    });

    // Cron görevlerini SADECE Master süreçte başlat (tekrarlı çalışmayı önler)
    const initMasterTasks = async () => {
        try {
            // Master süreç için gerekli yükleyiciler
            require('dotenv').config();
            const loader = require('./loaders');
            // Sadece cron işleri için DB bağlantısı
            await loader.init();

            // Cron görevlerini başlat
            const { initializeCronJobs } = require('./jobs/cronScheduler');
            initializeCronJobs();
            logger.info('Cron görevleri Master süreçte başlatıldı');
        } catch (error) {
            logger.error(`Master başlatma hatası: ${error.message}`);
        }
    };

    initMasterTasks();

    // Master için temiz kapanış (Graceful Shutdown)
    const shutdownMaster = () => {
        logger.info('Master kapanma sinyali aldı');

        // Tüm işçilere kapanma sinyali gönder
        for (const id in cluster.workers) {
            cluster.workers[id].send('shutdown');
            cluster.workers[id].kill('SIGTERM');
        }

        setTimeout(() => {
            process.exit(0);
        }, 5000);
    };

    process.on('SIGTERM', shutdownMaster);
    process.on('SIGINT', shutdownMaster);

} else {
    // ========== WORKER (İŞÇİ) SÜRECİ ==========
    require('dotenv').config();

    const app = require('./app');
    const loader = require('./loaders');
    const { initializeSocket } = require('./socket/socketHandler');
    const { messageSubscriber } = require('./subscribers');

    const PORT = process.env.PORT || 3000;

    const startWorker = async () => {
        try {
            // Bağlantıları başlat
            await loader.init();

            // HTTP sunucusu oluştur
            const server = http.createServer(app);

            // Socket.IO yapılandır (sticky sessions desteği ile)
            const io = new Server(server, {
                cors: {
                    origin: process.env.CORS_ORIGIN || '*',
                    methods: ['GET', 'POST'],
                    credentials: true,
                },
                pingTimeout: 60000,
                pingInterval: 25000,
            });

            // Socket handler'ları başlat
            initializeSocket(io);

            // Subscriber için Socket.IO örneğini ayarla
            messageSubscriber.setSocketIO(io);

            // RabbitMQ consumer'ı başlat (her işçi dinler)
            await messageSubscriber.startConsumer();

            // Sunucuyu dinlemeye başla (port paylaşılır)
            server.listen(PORT, () => {
                logger.info(`İşçi ${process.pid} port ${PORT} üzerinde çalışıyor`);
            });

            // İşçi için temiz kapanış
            const gracefulShutdown = async (signal) => {
                logger.info(`İşçi ${process.pid} ${signal} aldı`);

                server.close(async () => {
                    logger.info('HTTP sunucusu kapatıldı');
                    try {
                        await loader.shutdown();
                        process.exit(0);
                    } catch (error) {
                        logger.error(`Kapanma sırasında hata: ${error.message}`);
                        process.exit(1);
                    }
                });

                // Zaman aşımı durumunda zorla kapat
                setTimeout(() => {
                    logger.error('Zaman aşımı - zorla kapatılıyor');
                    process.exit(1);
                }, 10000);
            };

            process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
            process.on('SIGINT', () => gracefulShutdown('SIGINT'));

            // Master'dan gelen mesajları dinle
            process.on('message', (msg) => {
                if (msg === 'shutdown') {
                    gracefulShutdown('master-shutdown');
                }
            });

        } catch (error) {
            logger.error(`İşçi başlatılamadı: ${error.message}`);
            process.exit(1);
        }
    };

    startWorker();
}
