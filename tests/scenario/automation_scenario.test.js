const mongoose = require('mongoose');
const { runMessagePlanningJob } = require('../../src/jobs/messagePlanningJob');
const { runQueueWorkerJob } = require('../../src/jobs/queueWorkerJob');
const { processAutoMessage, setSocketIO } = require('../../src/subscribers/messageSubscriber');
const User = require('../../src/models/User');
const AutoMessage = require('../../src/models/AutoMessage');
const Message = require('../../src/models/Message');
const Conversation = require('../../src/models/Conversation');

// Mock specific parts for this scenario
jest.mock('../../src/config/redis', () => {
    const mockRedis = {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        getUserSocket: jest.fn().mockResolvedValue('socket_123'),
        addOnlineUser: jest.fn(),
        setUserSocket: jest.fn(),
    };
    return {
        getRedisClient: jest.fn(() => mockRedis),
        redisService: mockRedis // Export mock directly if used by service
    };
});

// Mock Redis Service specifically if imported directly
jest.mock('../../src/services/redisService', () => ({
    getUserSocket: jest.fn().mockResolvedValue('socket_123'),
    addOnlineUser: jest.fn(),
    setUserSocket: jest.fn(),
}));


jest.mock('../../src/config/rabbitmq', () => ({
    getChannel: jest.fn(() => ({
        sendToQueue: jest.fn().mockReturnValue(true),
        ack: jest.fn(),
        nack: jest.fn(),
    })),
    QUEUES: { MESSAGE_SENDING: 'message_sending_queue' },
    connectRabbitMQ: jest.fn(),
}));

jest.mock('../../src/services/queueService', () => ({
    publishAutoMessage: jest.fn().mockResolvedValue(true)
}));

describe('Automation Scenario: Planning -> Queueing -> Processing', () => {
    let mockIo;

    beforeAll(async () => {
        // Mock Socket.IO
        mockIo = {
            to: jest.fn().mockReturnThis(),
            emit: jest.fn(),
        };
        setSocketIO(mockIo);
    });

    afterEach(async () => {
        await User.deleteMany({});
        await AutoMessage.deleteMany({});
        await Message.deleteMany({});
        await Conversation.deleteMany({});
        jest.clearAllMocks();
    });

    afterAll(async () => {
        // Global teardown handles disconnect
    });

    test('Full Flow: Planning -> Queueing -> Processing', async () => {
        // 1. Setup Users
        const users = [];
        for (let i = 0; i < 4; i++) {
            users.push(await User.create({
                username: `user${i}`,
                email: `user${i}@example.com`,
                password: 'password123',
                lastActiveAt: new Date()
            }));
        }

        // 2. Planning Phase
        console.log('Running Planning Job...');
        const planningResult = await runMessagePlanningJob();

        expect(planningResult.paired).toBeGreaterThan(0);

        const autoMessages = await AutoMessage.find({});
        expect(autoMessages.length).toBeGreaterThan(0);
        console.log(`Created ${autoMessages.length} auto messages.`);

        // 3. Queueing Phase
        // Manually set one message to be "due" (past sendDate)
        const targetMsg = autoMessages[0];
        targetMsg.sendDate = new Date(Date.now() - 10000); // 10s ago
        await targetMsg.save();

        console.log('Running Queue Worker Job...');
        const queueResult = await runQueueWorkerJob();

        expect(queueResult.queued).toBeGreaterThan(0);

        const queuedMsg = await AutoMessage.findById(targetMsg._id);
        expect(queuedMsg.isQueued).toBe(true);
        console.log(`Message ${queuedMsg._id} queued.`);

        // 4. Processing Phase
        // Simulate RabbitMQ consumer receiving the message
        const payload = {
            autoMessageId: queuedMsg._id.toString(),
            senderId: queuedMsg.sender.toString(),
            receiverId: queuedMsg.receiver.toString(),
            content: queuedMsg.content
        };

        console.log('Processing Message via Subscriber...');
        await processAutoMessage(payload);

        // Verify Database updates
        const sentMsg = await AutoMessage.findById(targetMsg._id);
        expect(sentMsg.isSent).toBe(true);

        const realMessage = await Message.findOne({
            sender: queuedMsg.sender,
            content: queuedMsg.content
        });
        expect(realMessage).toBeTruthy();
        console.log(`Real message created: ${realMessage._id}`);

        // Verify Socket emission (mocked)
        expect(mockIo.to).toHaveBeenCalled();
        expect(mockIo.emit).toHaveBeenCalledWith('message_received', expect.any(Object));
        console.log('Socket event emitted.');
    });
});
