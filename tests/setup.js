const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let mongoServer;

// Mock Redis
jest.mock('../src/config/redis', () => {
    const mockRedis = {
        get: jest.fn().mockResolvedValue(null),
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        sadd: jest.fn().mockResolvedValue(1),
        srem: jest.fn().mockResolvedValue(1),
        smembers: jest.fn().mockResolvedValue([]),
        sismember: jest.fn().mockResolvedValue(0),
        scard: jest.fn().mockResolvedValue(0),
        quit: jest.fn().mockResolvedValue('OK'),
    };

    return {
        connectRedis: jest.fn(() => mockRedis),
        getRedisClient: jest.fn(() => mockRedis),
        closeRedis: jest.fn(),
    };
});

// Mock RabbitMQ
// RabbitMQ Mock with Singleton Channel
const mockChannel = {
    assertQueue: jest.fn(),
    sendToQueue: jest.fn().mockReturnValue(true),
    consume: jest.fn(),
    ack: jest.fn()
};

jest.mock('../src/config/rabbitmq', () => ({
    connectRabbitMQ: jest.fn(),
    getChannel: jest.fn(() => mockChannel),
    getConnection: jest.fn(),
    closeRabbitMQ: jest.fn(),
    QUEUES: { MESSAGE_SENDING: 'message_sending_queue' },
}));

// Setup before all tests
beforeAll(async () => {
    if (process.env.MONGODB_URI_TEST) {
        await mongoose.connect(process.env.MONGODB_URI_TEST);
    } else {
        mongoServer = await MongoMemoryServer.create();
        const mongoUri = mongoServer.getUri();
        await mongoose.connect(mongoUri);
    }
});

// Cleanup after each test
afterEach(async () => {
    if (process.env.SKIP_DB_CLEANUP) return;

    const collections = mongoose.connection.collections;
    for (const key in collections) {
        await collections[key].deleteMany({});
    }
});

// Cleanup after all tests
afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
        await mongoServer.stop();
    }
});
