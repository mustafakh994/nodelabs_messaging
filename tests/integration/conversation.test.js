const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Conversation = require('../../src/models/Conversation');
const Message = require('../../src/models/Message');

describe('Conversation API', () => {
    let token;
    let user1;
    let user2;

    beforeEach(async () => {
        // Create users
        user1 = await User.create({
            username: 'user1',
            email: 'user1@example.com',
            password: 'password123',
        });

        user2 = await User.create({
            username: 'user2',
            email: 'user2@example.com',
            password: 'password123',
        });

        // Login and get token
        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'user1@example.com',
                password: 'password123',
            });

        token = loginRes.body.data.accessToken;
    });

    describe('POST /api/conversations', () => {
        it('should create a new conversation', async () => {
            const res = await request(app)
                .post('/api/conversations')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    participantId: user2._id.toString(),
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.conversation.participants).toHaveLength(2);
        });

        it('should return existing conversation if already exists', async () => {
            // Create first conversation
            await request(app)
                .post('/api/conversations')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    participantId: user2._id.toString(),
                });

            // Try to create again
            const res = await request(app)
                .post('/api/conversations')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    participantId: user2._id.toString(),
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.success).toBe(true);

            // Should only have one conversation
            const count = await Conversation.countDocuments();
            expect(count).toBe(1);
        });

        it('should fail with invalid participant ID', async () => {
            const res = await request(app)
                .post('/api/conversations')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    participantId: 'invalid-id',
                });

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });

    describe('GET /api/conversations', () => {
        it('should list user conversations', async () => {
            // Create a conversation
            await Conversation.create({
                participants: [user1._id, user2._id],
            });

            const res = await request(app)
                .get('/api/conversations')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.conversations).toHaveLength(1);
        });
    });

    describe('GET /api/conversations/:id/messages', () => {
        it('should get messages in a conversation', async () => {
            // Create conversation and messages
            const conversation = await Conversation.create({
                participants: [user1._id, user2._id],
            });

            await Message.create({
                conversation: conversation._id,
                sender: user1._id,
                content: 'Hello!',
            });

            await Message.create({
                conversation: conversation._id,
                sender: user2._id,
                content: 'Hi there!',
            });

            const res = await request(app)
                .get(`/api/conversations/${conversation._id}/messages`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.messages).toHaveLength(2);
        });
    });

    describe('POST /api/conversations/:id/messages', () => {
        it('should send a message', async () => {
            const conversation = await Conversation.create({
                participants: [user1._id, user2._id],
            });

            const res = await request(app)
                .post(`/api/conversations/${conversation._id}/messages`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    content: 'Hello, World!',
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.message.content).toBe('Hello, World!');
        });

        it('should fail with empty content', async () => {
            const conversation = await Conversation.create({
                participants: [user1._id, user2._id],
            });

            const res = await request(app)
                .post(`/api/conversations/${conversation._id}/messages`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    content: '',
                });

            expect(res.statusCode).toBe(400);
            expect(res.body.success).toBe(false);
        });
    });
});
