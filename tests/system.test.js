const request = require('supertest');
const { createServer } = require('http');
const { Server } = require('socket.io');
const Client = require('socket.io-client');
const mongoose = require('mongoose');
const app = require('../src/app');
const { initializeSocket } = require('../src/socket/socketHandler');

// Models
const User = require('../src/models/User');
const AutoMessage = require('../src/models/AutoMessage');
const Message = require('../src/models/Message');

// Jobs & Services
const { runMessagePlanningJob } = require('../src/jobs/messagePlanningJob');
const { runQueueWorkerJob } = require('../src/jobs/queueWorkerJob');
const { processAutoMessage } = require('../src/subscribers/messageSubscriber');

// Mocks (relies on tests/setup.js for DB/Redis/RabbitMQ mocks)
const { getChannel } = require('../src/config/rabbitmq');

// FORCE SKIP DB CLEANUP for E2E state persistence across tests
process.env.SKIP_DB_CLEANUP = 'true';

describe('System E2E Tests', () => {
    let server;
    let io;
    let serverAddress;
    let clientA, clientB;
    let tokenA, tokenB;
    let userIdA, userIdB;

    beforeAll(async () => {
        // Create HTTP server for Socket.IO tests
        server = createServer(app);

        // Clear DB to ensure fresh start
        if (mongoose.connection.readyState === 1) {
            const collections = mongoose.connection.collections;
            for (const key in collections) {
                await collections[key].deleteMany({});
            }
        }

        // Configuration closely matching src/server.js
        io = new Server(server, {
            cors: { origin: '*' }
        });

        initializeSocket(io);

        // Required for messageSubscriber to emit events
        const { setSocketIO } = require('../src/subscribers/messageSubscriber');
        setSocketIO(io);

        await new Promise(resolve => {
            server.listen(() => {
                const port = server.address().port;
                serverAddress = `http://localhost:${port}`;
                resolve();
            });
        });
    });

    afterAll(async () => {
        if (clientA) clientA.disconnect();
        if (clientB) clientB.disconnect();
        io.close();

        // Manual Cleanup since we skipped automatic cleanup
        const collections = mongoose.connection.collections;
        for (const key in collections) {
            await collections[key].deleteMany({});
        }

        await new Promise(resolve => server.close(resolve));
    });

    describe('Scenario 1: User Authentication Flow', () => {
        it('Register: Should register UserA and UserB', async () => {
            const resA = await request(app)
                .post('/api/auth/register')
                .send({
                    username: 'UserA',
                    email: 'usera@example.com',
                    password: 'password123'
                });
            expect(resA.status).toBe(201);
            userIdA = resA.body.data.user.id;

            const resB = await request(app)
                .post('/api/auth/register')
                .send({
                    username: 'UserB',
                    email: 'userb@example.com',
                    password: 'password123'
                });
            expect(resB.status).toBe(201);
            userIdB = resB.body.data.user.id;
        });

        it('Login: Should login UserA and return token', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'usera@example.com',
                    password: 'password123'
                });

            expect(res.status).toBe(200);
            tokenA = res.body.data.accessToken;
        });

        it('Login: Should login UserB and return token', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: 'userb@example.com',
                    password: 'password123'
                });

            expect(res.status).toBe(200);
            tokenB = res.body.data.accessToken;
        });

        it('Profile Check: Should return correct user data', async () => {
            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${tokenA}`);

            expect(res.status).toBe(200);
            expect(res.body.data.user.username).toBe('UserA');
        });
    });

    describe('Scenario 2: Real-Time Communication (Socket.IO)', () => {
        it('Connection: Client A and B should connect', (done) => {
            console.log('DEBUG: UserA ID:', userIdA);
            console.log('DEBUG: TokenA:', tokenA ? 'Exists' : 'MISSING');

            if (!tokenA || !tokenB) {
                done(new Error('Tokens missing - Scenario 1 failed or skipped'));
                return;
            }

            let connectedCount = 0;
            const checkDone = () => {
                connectedCount++;
                if (connectedCount === 2) done();
            };

            const options = {
                transports: ['websocket'],
                forceNew: true,
                reconnectionDelay: 0,
            };

            clientA = Client(serverAddress, { ...options, auth: { token: tokenA } });
            clientB = Client(serverAddress, { ...options, auth: { token: tokenB } });

            clientA.on('connect', checkDone);
            clientB.on('connect', checkDone);

            clientA.on('connect_error', (err) => console.error('Client A Connect Error:', err.message));
            clientB.on('connect_error', (err) => console.error('Client B Connect Error:', err.message));
        });

        it('Online Status: Client B should receive user_online event', (done) => {
            // Setup listener first
            const listener = (data) => {
                if (data.username === 'UserA' && data.online === true) {
                    clientB.off('user_online', listener); // cleanup
                    done();
                }
            };
            clientB.on('user_online', listener);

            // Trigger sequence
            clientA.disconnect();
            setTimeout(() => {
                clientA.connect();
            }, 100);
        });

        it('Messaging: Client A sends message to Client B', (done) => {
            const Conversation = require('../src/models/Conversation');
            Conversation.create({
                participants: [userIdA, userIdB]
            }).then(conv => {
                const convId = conv._id.toString();

                clientB.emit('join_room', { conversationId: convId });

                clientB.on('room_joined', () => {
                    clientB.on('message_received', (data) => {
                        try {
                            expect(data.message.content).toBe('Hello UserB');
                            expect(data.message.sender.username).toBe('UserA');
                            expect(data.message.conversationId).toBe(convId);
                            done();
                        } catch (e) { done(e); }
                    });

                    clientA.emit('send_message', {
                        conversationId: convId,
                        content: 'Hello UserB'
                    });
                });
            });
        });

        it('Disconnect: Should update online status', (done) => {
            clientB.once('user_online', (data) => {
                try {
                    expect(data.username).toBe('UserA');
                    expect(data.online).toBe(false);
                    done();
                } catch (e) { done(e); }
            });
            clientA.disconnect();
        });
    });

    describe('Scenario 3: Automation Pipeline (Cron & Queue Logic)', () => {
        it('Step 1 (Planning): Should create AutoMessage documents', async () => {
            const result = await runMessagePlanningJob();
            expect(result.paired).toBeGreaterThan(0);

            const autoMessages = await AutoMessage.find({});
            expect(autoMessages.length).toBeGreaterThan(0);
            expect(autoMessages[0].isQueued).toBe(false);
        });

        it('Step 2 (Queue): Should push messages to RabbitMQ', async () => {
            const am = await AutoMessage.findOne({});
            am.sendDate = new Date(Date.now() - 60000);
            await am.save();

            const result = await runQueueWorkerJob();
            expect(result.queued).toBeGreaterThan(0);

            const channel = getChannel();
            expect(channel.sendToQueue).toHaveBeenCalled();

            const updatedAm = await AutoMessage.findById(am._id);
            expect(updatedAm.isQueued).toBe(true);
        });

        it('Step 3 (Consumer): Should process message', async () => {
            const am = await AutoMessage.findOne({ isQueued: true });
            const mockMsgData = {
                autoMessageId: am._id.toString(),
                senderId: am.sender.toString(),
                receiverId: am.receiver.toString(),
                content: am.content
            };

            await processAutoMessage(mockMsgData);

            const msg = await Message.findOne({ content: am.content });
            expect(msg).toBeTruthy();
            expect(msg.sender.toString()).toBe(am.sender.toString());

            const finalAm = await AutoMessage.findById(am._id);
            expect(finalAm.isSent).toBe(true);
        });
    });
});
