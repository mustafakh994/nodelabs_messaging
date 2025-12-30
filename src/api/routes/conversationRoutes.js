const express = require('express');
const router = express.Router();
const conversationController = require('../controllers/conversationController');
const messageController = require('../controllers/messageController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { validate } = require('../middlewares/validator');
const { conversationSchemas, messageSchemas } = require('../../validators/schemas');
const { messageLimiter } = require('../middlewares/rateLimiter');

/**
 * @swagger
 * /api/conversations:
 *   get:
 *     summary: Kullanıcının sohbetlerini getir
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Sohbet listesi
 */
router.get('/', authMiddleware, conversationController.getConversations);

/**
 * @swagger
 * /api/conversations:
 *   post:
 *     summary: Sohbet oluştur veya mevcut olanı getir
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - participantId
 *             properties:
 *               participantId:
 *                 type: string
 *                 description: Diğer katılımcının ID'si
 *     responses:
 *       201:
 *         description: Sohbet oluşturuldu/getirildi
 */
router.post(
    '/',
    authMiddleware,
    validate(conversationSchemas.create),
    conversationController.createOrGetConversation
);

/**
 * @swagger
 * /api/conversations/{id}:
 *   get:
 *     summary: Tek bir sohbeti getir
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Sohbet detayları
 */
router.get(
    '/:id',
    authMiddleware,
    validate(conversationSchemas.params, 'params'),
    conversationController.getConversation
);

/**
 * @swagger
 * /api/conversations/{id}:
 *   delete:
 *     summary: Sohbeti sil
 *     tags: [Conversations]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Sohbet silindi
 */
router.delete(
    '/:id',
    authMiddleware,
    validate(conversationSchemas.params, 'params'),
    conversationController.deleteConversation
);

/**
 * @swagger
 * /api/conversations/{id}/messages:
 *   get:
 *     summary: Sohbetteki mesajları getir
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *     responses:
 *       200:
 *         description: Mesaj listesi
 */
router.get(
    '/:id/messages',
    authMiddleware,
    validate(conversationSchemas.params, 'params'),
    messageController.getMessages
);

/**
 * @swagger
 * /api/conversations/{id}/messages:
 *   post:
 *     summary: Mesaj gönder
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - content
 *             properties:
 *               content:
 *                 type: string
 *                 maxLength: 5000
 *     responses:
 *       201:
 *         description: Mesaj gönderildi
 */
router.post(
    '/:id/messages',
    authMiddleware,
    messageLimiter,
    validate(conversationSchemas.params, 'params'),
    validate(messageSchemas.send),
    messageController.sendMessage
);

module.exports = router;
