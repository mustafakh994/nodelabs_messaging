/**
 * Arama Servisi (Search Service)
 * ElasticSearch entegrasyonu ile tam metin arama
 * Graceful degradation: ES çökse bile uygulama çalışmaya devam eder
 */

const { elasticClient, indexName } = require('../config/elasticsearch');
const logger = require('../utils/logger');

/**
 * ElasticSearch Aktif mi?
 * Çevre değişkeni kontrolü yapar
 */
const isAvailable = () => {
    return !!process.env.ELASTICSEARCH_NODE;
};

/**
 * Mesajı İndeksle (Arka Planda, Hata Tolere Edilir)
 * ES çökse bile ana akış (mesaj gönderme) başarısız olmaz
 * Sadece uyarı loglanır
 */
const indexMessage = async (message) => {
    // ES yapılandırılmamışsa sessizce çık
    if (!isAvailable()) {
        return false;
    }

    try {
        await elasticClient.index({
            index: indexName,
            id: message._id.toString(),
            document: {
                id: message._id.toString(),
                content: message.content,
                senderId: message.sender._id ? message.sender._id.toString() : message.sender.toString(),
                senderUsername: message.sender.username || 'bilinmiyor',
                conversationId: message.conversation.toString(),
                timestamp: message.createdAt || new Date().toISOString(),
            },
        });

        logger.debug(`Mesaj indekslendi: ${message._id}`);
        return true;
    } catch (error) {
        // Hata olsa bile ana akışı bozmuyoruz
        logger.warn(`ElasticSearch indeksleme başarısız (kritik değil): ${error.message}`);
        return false;
    }
};

/**
 * Toplu Mesaj İndeksle
 * Birden fazla mesajı tek seferde indeksler
 * Performans optimizasyonu için
 */
const bulkIndexMessages = async (messages) => {
    if (!isAvailable() || messages.length === 0) {
        return false;
    }

    try {
        const operations = messages.flatMap((msg) => [
            { index: { _index: indexName, _id: msg._id.toString() } },
            {
                id: msg._id.toString(),
                content: msg.content,
                senderId: msg.sender._id ? msg.sender._id.toString() : msg.sender.toString(),
                conversationId: msg.conversation.toString(),
                timestamp: msg.createdAt || new Date().toISOString(),
            },
        ]);

        await elasticClient.bulk({ operations });
        logger.debug(`Toplu indeksleme: ${messages.length} mesaj`);
        return true;
    } catch (error) {
        logger.warn(`Toplu indeksleme başarısız: ${error.message}`);
        return false;
    }
};

/**
 * Mesajlarda Ara (Fuzzy Matching)
 * Yazım hatalarını tolere eden bulanık arama
 * ES yoksa boş sonuç döner
 */
const searchMessages = async (query, page = 1, limit = 20) => {
    if (!isAvailable()) {
        logger.debug('ElasticSearch yapılandırılmamış, boş sonuç dönülüyor');
        return { hits: [], total: 0 };
    }

    try {
        const from = (page - 1) * limit;

        const result = await elasticClient.search({
            index: indexName,
            body: {
                from,
                size: limit,
                query: {
                    bool: {
                        should: [
                            {
                                match: {
                                    content: {
                                        query,
                                        fuzziness: 'AUTO', // Otomatik yazım hatası toleransı
                                        boost: 2,
                                    },
                                },
                            },
                            {
                                match_phrase_prefix: {
                                    content: {
                                        query,
                                        boost: 3, // Tam eşleşme daha yüksek skor
                                    },
                                },
                            },
                        ],
                    },
                },
                highlight: {
                    fields: {
                        content: {
                            pre_tags: ['<mark>'],
                            post_tags: ['</mark>'],
                        },
                    },
                },
                sort: [{ _score: { order: 'desc' } }, { timestamp: { order: 'desc' } }],
            },
        });

        const hits = result.hits.hits.map((hit) => ({
            id: hit._id,
            score: hit._score,
            highlight: hit.highlight?.content?.[0] || null,
            ...hit._source,
        }));

        return {
            hits,
            total: typeof result.hits.total === 'number' ? result.hits.total : result.hits.total.value,
        };
    } catch (error) {
        logger.error(`Arama hatası: ${error.message}`);
        return { hits: [], total: 0 };
    }
};

/**
 * Mesajı İndeksten Sil
 * Mesaj veritabanından silindiğinde çağrılır
 */
const deleteMessage = async (messageId) => {
    if (!isAvailable()) return false;

    try {
        await elasticClient.delete({
            index: indexName,
            id: messageId.toString(),
        });
        return true;
    } catch (error) {
        logger.warn(`ES'ten silme başarısız: ${error.message}`);
        return false;
    }
};

module.exports = {
    indexMessage,
    bulkIndexMessages,
    searchMessages,
    deleteMessage,
    isAvailable,
};
