/**
 * Swagger API Dökümantasyonu
 * OpenAPI 3.0 standardına uygun API tanımları
 * Otomatik dökümantasyon oluşturma ayarları
 */

const swaggerJsdoc = require('swagger-jsdoc');

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'NodeLabs Mesajlaşma API',
            version: '1.0.0',
            description: 'Gerçek zamanlı mesajlaşma sistemi API dökümantasyonu',
            contact: {
                name: 'API Destek',
            },
        },
        servers: [
            {
                url: `http://localhost:${process.env.PORT || 3000}`,
                description: 'Geliştirme Sunucusu',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT', // Token formatı
                },
            },
            schemas: {
                // Şema Tanımları
                User: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        username: { type: 'string' },
                        email: { type: 'string', format: 'email' },
                        isActive: { type: 'boolean' },
                        lastSeen: { type: 'string', format: 'date-time' },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                Conversation: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        participants: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/User' },
                        },
                        lastMessage: { $ref: '#/components/schemas/Message' },
                        lastActivity: { type: 'string', format: 'date-time' },
                    },
                },
                Message: {
                    type: 'object',
                    properties: {
                        id: { type: 'string' },
                        conversation: { type: 'string' },
                        sender: { $ref: '#/components/schemas/User' },
                        content: { type: 'string' },
                        isRead: { type: 'boolean' },
                        createdAt: { type: 'string', format: 'date-time' },
                    },
                },
                Error: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string' },
                    },
                },
            },
        },
        // API Etiketleri
        tags: [
            { name: 'Auth', description: 'Kimlik doğrulama işlemleri' },
            { name: 'Users', description: 'Kullanıcı yönetimi' },
            { name: 'Conversations', description: 'Sohbet yönetimi' },
            { name: 'Messages', description: 'Mesaj işlemleri' },
        ],
    },
    // Dökümante edilecek dosyalar
    apis: ['./src/api/routes/*.js'],
};

// Swagger spesifikasyonunu oluştur
const swaggerSpec = swaggerJsdoc(options);

module.exports = { swaggerSpec };
