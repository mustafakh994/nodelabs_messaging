/**
 * Comprehensive API Endpoint Test
 * Tests all endpoints to ensure they're working correctly
 */

const axios = require('axios');

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
let authToken = '';
let userId = '';
let conversationId = '';

// Test results tracker
const results = {
    passed: 0,
    failed: 0,
    tests: []
};

// Helper function to log test results
function logTest(name, passed, details = '') {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} - ${name}`);
    if (details) console.log(`   ${details}`);

    results.tests.push({ name, passed, details });
    if (passed) results.passed++;
    else results.failed++;
}

// Helper to make authenticated requests
async function authRequest(method, url, data = null) {
    const config = {
        method,
        url: `${BASE_URL}${url}`,
        headers: authToken ? { 'Authorization': `Bearer ${authToken}` } : {},
    };
    if (data) config.data = data;
    return axios(config);
}

async function runTests() {
    console.log('='.repeat(70));
    console.log('🧪 COMPREHENSIVE API ENDPOINT TEST');
    console.log('='.repeat(70));
    console.log(`Base URL: ${BASE_URL}\n`);

    // ========== HEALTH CHECK ==========
    console.log('📋 Testing Health Check...');
    try {
        const res = await axios.get(`${BASE_URL}/health`);
        logTest('GET /health', res.status === 200, `Status: ${res.data.status}`);
    } catch (error) {
        logTest('GET /health', false, error.message);
    }

    // ========== AUTH ENDPOINTS ==========
    console.log('\n🔐 Testing Authentication Endpoints...');

    // Register User
    try {
        const res = await axios.post(`${BASE_URL}/api/auth/register`, {
            username: `testuser_${Date.now()}`,
            email: `test_${Date.now()}@example.com`,
            password: 'password123'
        });
        logTest('POST /api/auth/register', res.status === 201, 'User registered');
    } catch (error) {
        logTest('POST /api/auth/register', false, error.response?.data?.message || error.message);
    }

    // Login
    const testEmail = 'usera@example.com';
    const testPassword = 'password123';

    try {
        const res = await axios.post(`${BASE_URL}/api/auth/login`, {
            email: testEmail,
            password: testPassword
        });
        authToken = res.data.token;
        userId = res.data.user.id;
        logTest('POST /api/auth/login', res.status === 200 && authToken, 'Token received');
    } catch (error) {
        logTest('POST /api/auth/login', false, error.response?.data?.message || error.message);
    }

    // Get Current User
    try {
        const res = await authRequest('GET', '/api/auth/me');
        logTest('GET /api/auth/me', res.status === 200, `User: ${res.data.user.username}`);
    } catch (error) {
        logTest('GET /api/auth/me', false, error.response?.data?.message || error.message);
    }

    // ========== USER ENDPOINTS ==========
    console.log('\n👥 Testing User Endpoints...');

    // List Users
    try {
        const res = await authRequest('GET', '/api/user/list');
        logTest('GET /api/user/list', res.status === 200, `Found ${res.data.users?.length || 0} users`);
    } catch (error) {
        logTest('GET /api/user/list', false, error.response?.data?.message || error.message);
    }

    // Get User Profile
    try {
        const res = await authRequest('GET', `/api/user/${userId}`);
        logTest('GET /api/user/:id', res.status === 200, `Profile: ${res.data.user.username}`);
    } catch (error) {
        logTest('GET /api/user/:id', false, error.response?.data?.message || error.message);
    }

    // Update Profile
    try {
        const res = await authRequest('PATCH', '/api/user/profile', {
            bio: 'Test bio updated'
        });
        logTest('PATCH /api/user/profile', res.status === 200, 'Profile updated');
    } catch (error) {
        logTest('PATCH /api/user/profile', false, error.response?.data?.message || error.message);
    }

    // ========== CONVERSATION ENDPOINTS ==========
    console.log('\n💬 Testing Conversation Endpoints...');

    // Get Conversations
    try {
        const res = await authRequest('GET', '/api/conversations');
        conversationId = res.data.conversations?.[0]?._id;
        logTest('GET /api/conversations', res.status === 200, `Found ${res.data.conversations?.length || 0} conversations`);
    } catch (error) {
        logTest('GET /api/conversations', false, error.response?.data?.message || error.message);
    }

    // Create Conversation (if we have another user)
    try {
        // First, search for another user
        const searchRes = await authRequest('GET', '/api/user/list');
        const otherUser = searchRes.data.users?.find(u => u._id !== userId);

        if (otherUser) {
            const res = await authRequest('POST', '/api/conversations', {
                participantId: otherUser._id
            });
            conversationId = res.data.conversation._id;
            logTest('POST /api/conversations', res.status === 201, `Created conversation: ${conversationId}`);
        } else {
            logTest('POST /api/conversations', false, 'No other user found to create conversation');
        }
    } catch (error) {
        logTest('POST /api/conversations', false, error.response?.data?.message || error.message);
    }

    // ========== MESSAGE ENDPOINTS ==========
    console.log('\n📨 Testing Message Endpoints...');

    if (conversationId) {
        // Get Messages
        try {
            const res = await authRequest('GET', `/api/conversations/${conversationId}/messages`);
            logTest('GET /api/conversations/:id/messages', res.status === 200, `Found ${res.data.messages?.length || 0} messages`);
        } catch (error) {
            logTest('GET /api/conversations/:id/messages', false, error.response?.data?.message || error.message);
        }

        // Send Message
        try {
            const res = await authRequest('POST', `/api/conversations/${conversationId}/messages`, {
                content: 'Test message from endpoint test'
            });
            logTest('POST /api/conversations/:id/messages', res.status === 201, 'Message sent');
        } catch (error) {
            logTest('POST /api/conversations/:id/messages', false, error.response?.data?.message || error.message);
        }
    } else {
        logTest('GET /api/conversations/:id/messages', false, 'No conversation ID available');
        logTest('POST /api/conversations/:id/messages', false, 'No conversation ID available');
    }

    // ========== ERROR HANDLING TESTS ==========
    console.log('\n⚠️  Testing Error Handling...');

    // Invalid endpoint
    try {
        await axios.get(`${BASE_URL}/api/invalid-endpoint`);
        logTest('404 Error Handling', false, 'Should have returned 404');
    } catch (error) {
        logTest('404 Error Handling', error.response?.status === 404, 'Correctly returns 404');
    }

    // Unauthorized access
    try {
        await axios.get(`${BASE_URL}/api/auth/me`);
        logTest('401 Unauthorized', false, 'Should require authentication');
    } catch (error) {
        logTest('401 Unauthorized', error.response?.status === 401, 'Correctly requires auth');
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

    process.exit(results.failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch(error => {
    console.error('❌ Test suite failed:', error.message);
    process.exit(1);
});
