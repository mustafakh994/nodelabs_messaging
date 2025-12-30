/**
 * Comprehensive API Endpoint Test using Supertest
 * Bypasses rate limiting by testing the app directly
 */

const request = require('supertest');
const app = require('./src/app');
const mongoose = require('mongoose');

let authToken = '';
let userId = '';
let conversationId = '';

const results = {
    passed: 0,
    failed: 0,
    tests: []
};

function logTest(name, passed, details = '') {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${name}`);
    if (details) console.log(`   ${details}`);

    results.tests.push({ name, passed, details });
    if (passed) results.passed++;
    else results.failed++;
}

async function runTests() {
    console.log('='.repeat(70));
    console.log('🧪 COMPREHENSIVE API ENDPOINT TEST (Supertest)');
    console.log('='.repeat(70));

    // Connect to database
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nodelabs');
        console.log('✅ Connected to MongoDB\n');
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error.message);
        process.exit(1);
    }

    // ========== HEALTH CHECK ==========
    console.log('📋 Testing Health Check...');
    try {
        const res = await request(app).get('/health');
        logTest('GET /health', res.status === 200, `Status: ${res.body.status}`);
    } catch (error) {
        logTest('GET /health', false, error.message);
    }

    // ========== AUTH ENDPOINTS ==========
    console.log('\n🔐 Testing Authentication Endpoints...');

    // Login
    try {
        const res = await request(app)
            .post('/api/auth/login')
            .send({
                email: 'usera@example.com',
                password: 'password123'
            });

        if (res.status === 200 && res.body.token) {
            authToken = res.body.token;
            userId = res.body.user?.id || res.body.user?._id;
            logTest('POST /api/auth/login', true, `Token received, User: ${res.body.user?.username}`);
        } else {
            logTest('POST /api/auth/login', false, res.body.message || 'No token received');
        }
    } catch (error) {
        logTest('POST /api/auth/login', false, error.message);
    }

    // Get Current User
    if (authToken) {
        try {
            const res = await request(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${authToken}`);

            logTest('GET /api/auth/me', res.status === 200, `User: ${res.body.user?.username}`);
            if (!userId) userId = res.body.user?.id || res.body.user?._id;
        } catch (error) {
            logTest('GET /api/auth/me', false, error.message);
        }
    }

    // ========== USER ENDPOINTS ==========
    console.log('\n👥 Testing User Endpoints...');

    if (authToken) {
        // List Users
        try {
            const res = await request(app)
                .get('/api/user/list')
                .set('Authorization', `Bearer ${authToken}`);

            logTest('GET /api/user/list', res.status === 200, `Found ${res.body.users?.length || 0} users`);
        } catch (error) {
            logTest('GET /api/user/list', false, error.message);
        }

        // Get User Profile
        if (userId) {
            try {
                const res = await request(app)
                    .get(`/api/user/${userId}`)
                    .set('Authorization', `Bearer ${authToken}`);

                logTest('GET /api/user/:id', res.status === 200, `Profile: ${res.body.user?.username}`);
            } catch (error) {
                logTest('GET /api/user/:id', false, error.message);
            }
        }
    }

    // ========== CONVERSATION ENDPOINTS ==========
    console.log('\n💬 Testing Conversation Endpoints...');

    if (authToken) {
        // Get Conversations
        try {
            const res = await request(app)
                .get('/api/conversations')
                .set('Authorization', `Bearer ${authToken}`);

            conversationId = res.body.conversations?.[0]?._id;
            logTest('GET /api/conversations', res.status === 200, `Found ${res.body.conversations?.length || 0} conversations`);
        } catch (error) {
            logTest('GET /api/conversations', false, error.message);
        }

        // Create Conversation
        try {
            const listRes = await request(app)
                .get('/api/user/list')
                .set('Authorization', `Bearer ${authToken}`);

            const otherUser = listRes.body.users?.find(u => (u._id || u.id) !== userId);

            if (otherUser) {
                const res = await request(app)
                    .post('/api/conversations')
                    .set('Authorization', `Bearer ${authToken}`)
                    .send({ participantId: otherUser._id || otherUser.id });

                if (res.status === 201) {
                    conversationId = res.body.conversation?._id;
                    logTest('POST /api/conversations', true, `Created conversation`);
                } else {
                    logTest('POST /api/conversations', false, res.body.message);
                }
            } else {
                logTest('POST /api/conversations', false, 'No other user found');
            }
        } catch (error) {
            logTest('POST /api/conversations', false, error.message);
        }
    }

    // ========== MESSAGE ENDPOINTS ==========
    console.log('\n📨 Testing Message Endpoints...');

    if (authToken && conversationId) {
        // Get Messages
        try {
            const res = await request(app)
                .get(`/api/conversations/${conversationId}/messages`)
                .set('Authorization', `Bearer ${authToken}`);

            logTest('GET /api/conversations/:id/messages', res.status === 200, `Found ${res.body.messages?.length || 0} messages`);
        } catch (error) {
            logTest('GET /api/conversations/:id/messages', false, error.message);
        }

        // Send Message
        try {
            const res = await request(app)
                .post(`/api/conversations/${conversationId}/messages`)
                .set('Authorization', `Bearer ${authToken}`)
                .send({ content: 'Test message from endpoint test' });

            logTest('POST /api/conversations/:id/messages', res.status === 201, 'Message sent successfully');
        } catch (error) {
            logTest('POST /api/conversations/:id/messages', false, error.message);
        }
    } else {
        logTest('GET /api/conversations/:id/messages', false, 'No auth or conversation ID');
        logTest('POST /api/conversations/:id/messages', false, 'No auth or conversation ID');
    }

    // ========== ERROR HANDLING ==========
    console.log('\n⚠️  Testing Error Handling...');

    // 404
    try {
        const res = await request(app).get('/api/invalid-endpoint');
        logTest('404 Error Handling', res.status === 404, 'Correctly returns 404');
    } catch (error) {
        logTest('404 Error Handling', false, error.message);
    }

    // 401
    try {
        const res = await request(app).get('/api/auth/me');
        logTest('401 Unauthorized', res.status === 401, 'Correctly requires auth');
    } catch (error) {
        logTest('401 Unauthorized', false, error.message);
    }

    // ========== SUMMARY ==========
    console.log('\n' + '='.repeat(70));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(70));
    console.log(`Total Tests: ${results.passed + results.failed}`);
    console.log(`✅ Passed: ${results.passed}`);
    console.log(`❌ Failed: ${results.failed}`);
    console.log(`Success Rate: ${((results.passed / (results.passed + results.failed)) * 100).toFixed(1)}%`);
    console.log('='.repeat(70));

    if (results.failed > 0) {
        console.log('\n❌ Failed Tests:');
        results.tests.filter(t => !t.passed).forEach(t => {
            console.log(`   - ${t.name}: ${t.details}`);
        });
    }

    await mongoose.connection.close();
    process.exit(results.failed > 0 ? 1 : 0);
}

runTests().catch(error => {
    console.error('❌ Test suite failed:', error.message);
    process.exit(1);
});
