/**
 * ElasticSearch Yapılandırması
 * Arama motoru bağlantı ayarları
 */

const { Client } = require('@elastic/elasticsearch');
const logger = require('../utils/logger');

// Varsayılan Node adresi (Docker servisi veya localhost)
const ELASTIC_NODE = process.env.ELASTICSEARCH_NODE || 'http://localhost:9200';
const INDEX_NAME = process.env.ELASTICSEARCH_INDEX || 'messages';

let client = null;

// Sadece ENV değişkeni varsa client oluştur
if (process.env.ELASTICSEARCH_NODE) {
    client = new Client({
        node: ELASTIC_NODE,
        // SSL/TLS ayarları gerekirse buraya eklenir
        tls: {
            rejectUnauthorized: false
        }
    });
} else {
    // Mock client (ES yoksa hata vermemesi için)
    logger.warn('ElasticSearch Node tanımlı değil, arama özellikleri devre dışı.');
    client = {
        index: async () => { },
        search: async () => ({ hits: { hits: [], total: { value: 0 } } }),
        delete: async () => { },
        bulk: async () => { },
        cluster: { health: async () => ({ status: 'disabled' }) },
        indices: {
            exists: async () => false,
            create: async () => { },
        }
    };
}

/**
 * Bağlantıyı Kontrol Et
 * Küme (cluster) durumunu sorgular
 */
const checkConnection = async () => {
    if (!process.env.ELASTICSEARCH_NODE) return false;

    try {
        const health = await client.cluster.health();
        logger.info(`Elasticsearch küme durumu: ${health.status}`);
        return true;
    } catch (error) {
        logger.error(`Elasticsearch bağlantısı başarısız: ${error.message}`);
        return false;
    }
};

/**
 * İndeksi Oluştur
 * Mesajlar için gerekli mapping ayarlarını yapar
 */
const createIndex = async () => {
    if (!process.env.ELASTICSEARCH_NODE) return;

    try {
        const exists = await client.indices.exists({ index: INDEX_NAME });

        if (!exists) {
            await client.indices.create({
                index: INDEX_NAME,
                body: {
                    mappings: {
                        properties: {
                            content: { type: 'text' }, // Tam metin arama
                            senderId: { type: 'keyword' }, // Filtreleme
                            conversationId: { type: 'keyword' },
                            timestamp: { type: 'date' },
                        },
                    },
                },
            });
            logger.info(`Elasticsearch indeksi oluşturuldu: ${INDEX_NAME}`);
        }
    } catch (error) {
        logger.error(`İndeks oluşturma hatası: ${error.message}`);
    }
};

// Başlangıçta kontrol et
if (process.env.ELASTICSEARCH_NODE) {
    checkConnection().then((connected) => {
        if (connected) createIndex();
    });
}

module.exports = {
    elasticClient: client,
    indexName: INDEX_NAME,
    checkConnection,
};
