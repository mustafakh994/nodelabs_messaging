const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { validate } = require('../middlewares/validator');
const { messageSchemas } = require('../../validators/schemas');

/**
 * @swagger
 * /api/messages/search:
 *   get:
 *     summary: Mesajlarda arama yap
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Arama sorgusu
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
 *         description: Arama sonuçları
 */
router.get('/search', authMiddleware, messageController.searchMessages);

/**
 * @swagger
 * /api/messages/{id}:
 *   put:
 *     summary: Mesajı güncelle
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
 *       200:
 *         description: Mesaj güncellendi
 */
router.put(
    '/:id',
    authMiddleware,
    validate(messageSchemas.params, 'params'),
    validate(messageSchemas.update),
    messageController.updateMessage
);

/**
 * @swagger
 * /api/messages/{id}:
 *   delete:
 *     summary: Mesajı sil
 *     tags: [Messages]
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
 *         description: Mesaj silindi
 */
router.delete(
    '/:id',
    authMiddleware,
    validate(messageSchemas.params, 'params'),
    messageController.deleteMessage
);

module.exports = router;
