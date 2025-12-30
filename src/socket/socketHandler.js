/**
 * Socket.IO Handler
 * Gerçek zamanlı mesajlaşma için Socket.IO olaylarını yönetir
 * Service ve repository katmanlarını kullanır
 */

const { socketAuth } = require('./socketAuth');
const { messageRepository, conversationRepository } = require('../repositories');
const redisService = require('../services/redisService');
const conversationService = require('../services/conversationService');
const logger = require('../utils/logger');

/**
 * Socket.IO'yu Başlat
 * Bağlantı, mesaj ve odaya katılım olaylarını dinler
 */
const initializeSocket = (io) => {
    // Kimlik doğrulama middleware'i uygula
    io.use(socketAuth);

    io.on('connection', async (socket) => {
        const user = socket.user;
        logger.info(`Kullanıcı bağlandı: ${user.username} (${user.id})`);

        // Kullanıcıyı çevrimiçi olarak işaretle
        await redisService.addOnlineUser(user.id);
        await redisService.setUserSocket(user.id, socket.id);

        // Diğer kullanıcılara çevrimiçi bildir
        socket.broadcast.emit('user_online', {
            userId: user.id,
            username: user.username,
            online: true,
        });

        /**
         * Sohbet Odasına Katıl
         * Belirli bir sohbetin mesajlarını almak için
         */
        socket.on('join_room', async (data) => {
            const { conversationId } = data;

            try {
                // Kullanıcı bu sohbete erişebilir mi?
                const isParticipant = await conversationService.verifyParticipant(conversationId, user.id);

                if (!isParticipant) {
                    socket.emit('error', {
                        type: 'JOIN_ROOM_ERROR',
                        message: 'Sohbet bulunamadı veya erişim yetkiniz yok',
                    });
                    return;
                }

                // Odaya katıl
                socket.join(`conversation:${conversationId}`);
                logger.debug(`${user.username} odaya katıldı: ${conversationId}`);

                socket.emit('room_joined', {
                    conversationId,
                    success: true,
                });
            } catch (error) {
                logger.error(`Odaya katılma hatası: ${error.message}`);
                socket.emit('error', {
                    type: 'JOIN_ROOM_ERROR',
                    message: 'Odaya katılınamadı',
                });
            }
        });

        /**
         * Sohbet Odasından Ayrıl
         */
        socket.on('leave_room', (data) => {
            const { conversationId } = data;
            socket.leave(`conversation:${conversationId}`);
            logger.debug(`${user.username} odadan ayrıldı: ${conversationId}`);
        });

        /**
         * Gerçek Zamanlı Mesaj Gönder
         * WebSocket üzerinden anlık mesajlaşma
         */
        socket.on('send_message', async (data) => {
            const { conversationId, content } = data;

            try {
                // Sohbet kontrolü
                const conversation = await conversationRepository.findByIdAndParticipant(conversationId, user.id, false);

                if (!conversation) {
                    socket.emit('error', {
                        type: 'MESSAGE_ERROR',
                        message: 'Sohbet bulunamadı',
                    });
                    return;
                }

                // Mesajı oluştur
                const message = await messageRepository.create({
                    conversation: conversationId,
                    sender: user.id,
                    content,
                });

                // Odadaki herkese mesajı gönder
                io.to(`conversation:${conversationId}`).emit('message_received', {
                    message: {
                        id: message._id,
                        conversationId,
                        sender: {
                            id: message.sender._id,
                            username: message.sender.username,
                            email: message.sender.email,
                        },
                        content: message.content,
                        isRead: message.isRead,
                        createdAt: message.createdAt,
                    },
                });

                // Odada olmayan diğer katılımcılara bildirim
                const otherParticipants = conversation.participants.filter(
                    (p) => p.toString() !== user.id
                );

                for (const participantId of otherParticipants) {
                    const participantSocketId = await redisService.getUserSocket(participantId.toString());
                    if (participantSocketId) {
                        io.to(participantSocketId).emit('new_message_notification', {
                            conversationId,
                            message: {
                                id: message._id,
                                content: message.content,
                                sender: {
                                    id: user.id,
                                    username: user.username,
                                },
                                createdAt: message.createdAt,
                            },
                        });
                    }
                }

                logger.debug(`Mesaj gönderildi - Sohbet: ${conversationId}`);
            } catch (error) {
                logger.error(`Mesaj gönderme hatası: ${error.message}`);
                socket.emit('error', {
                    type: 'MESSAGE_ERROR',
                    message: 'Mesaj gönderilemedi',
                });
            }
        });

        /**
         * Mesajları Okundu Olarak İşaretle
         */
        socket.on('mark_read', async (data) => {
            const { conversationId } = data;

            try {
                await messageRepository.markAsRead(conversationId, user.id);

                // Diğer katılımcılara bildir
                socket.to(`conversation:${conversationId}`).emit('messages_read', {
                    conversationId,
                    readBy: user.id,
                });
            } catch (error) {
                logger.error(`Okundu işaretleme hatası: ${error.message}`);
            }
        });

        /**
         * Yazıyor Göstergesi
         */
        socket.on('typing_start', (data) => {
            const { conversationId } = data;
            socket.to(`conversation:${conversationId}`).emit('user_typing', {
                conversationId,
                userId: user.id,
                username: user.username,
                typing: true,
            });
        });

        socket.on('typing_stop', (data) => {
            const { conversationId } = data;
            socket.to(`conversation:${conversationId}`).emit('user_typing', {
                conversationId,
                userId: user.id,
                username: user.username,
                typing: false,
            });
        });

        /**
         * Çevrimiçi Kullanıcıları Getir
         */
        socket.on('get_online_users', async () => {
            const onlineUsers = await redisService.getOnlineUsers();
            const onlineCount = await redisService.getOnlineCount();
            socket.emit('online_users', {
                users: onlineUsers,
                count: onlineCount,
            });
        });

        /**
         * Kullanıcı Çevrimiçi mi Kontrol Et
         */
        socket.on('check_user_online', async (data) => {
            const { userId } = data;
            const isOnline = await redisService.isUserOnline(userId);
            socket.emit('user_online_status', {
                userId,
                online: isOnline,
            });
        });

        /**
         * Bağlantı Kesildi
         */
        socket.on('disconnect', async (reason) => {
            logger.info(`Kullanıcı ayrıldı: ${user.username} (${reason})`);

            // Çevrimiçi listesinden çıkar
            await redisService.removeOnlineUser(user.id);
            await redisService.removeUserSocket(user.id);

            // Diğer kullanıcılara çevrimdışı bildir
            socket.broadcast.emit('user_online', {
                userId: user.id,
                username: user.username,
                online: false,
            });
        });
    });

    logger.info('Socket.IO başlatıldı');
    return io;
};

module.exports = { initializeSocket };
