/**
 * Comprehensive API Endpoint Test (Rate-Limit Safe)
 * Tests all endpoints with delays to avoid rate limiting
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

// Helper to wait
const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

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
    console.log('🧪 COMPREHENSIVE API ENDPOINT TEST (Rate-Limit Safe)');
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
    await wait(1000);

    // ========== AUTH ENDPOINTS ==========
    console.log('\n🔐 Testing Authentication Endpoints...');

    // Login (skip registration since users exist)
    try {
        const res = await axios.post(`${BASE_URL}/api/auth/login`, {
            email: 'usera@example.com',
            password: 'password123'
        });

        if (res.data && res.data.token) {
            authToken = res.data.token;
            // Check response structure - could be res.data.user.id or res.data.user._id
            userId = res.data.user?.id || res.data.user?._id;
            logTest('POST /api/auth/login', true, `Token received, User ID: ${userId}`);
        } else {
            logTest('POST /api/auth/login', false, 'No token in response');
        }
    } catch (error) {
        logTest('POST /api/auth/login', false, error.response?.data?.message || error.message);
    }
    await wait(2000); // Wait longer after login to avoid rate limit

    // Get Current User
    if (authToken) {
        try {
            const res = await authRequest('GET', '/api/auth/me');
            if (!userId && res.data.user) {
                userId = res.data.user.id || res.data.user._id;
            }
            logTest('GET /api/auth/me', res.status === 200, `User: ${res.data.user?.username}`);
        } catch (error) {
            logTest('GET /api/auth/me', false, error.response?.data?.message || error.message);
        }
        await wait(1000);
    }

    // ========== USER ENDPOINTS ==========
    console.log('\n👥 Testing User Endpoints...');

    if (authToken) {
        // List Users
        try {
            const res = await authRequest('GET', '/api/user/list');
            logTest('GET /api/user/list', res.status === 200, `Found ${res.data.users?.length || 0} users`);
        } catch (error) {
            logTest('GET /api/user/list', false, error.response?.data?.message || error.message);
        }
        await wait(1000);

        // Get User Profile
        if (userId) {
            try {
                const res = await authRequest('GET', `/api/user/${userId}`);
                logTest('GET /api/user/:id', res.status === 200, `Profile: ${res.data.user?.username}`);
            } catch (error) {
                logTest('GET /api/user/:id', false, error.response?.data?.message || error.message);
            }
            await wait(1000);
        }
    }

    // ========== CONVERSATION ENDPOINTS ==========
    console.log('\n💬 Testing Conversation Endpoints...');

    if (authToken) {
        // Get Conversations
        try {
            const res = await authRequest('GET', '/api/conversations');
            conversationId = res.data.conversations?.[0]?._id;
            logTest('GET /api/conversations', res.status === 200, `Found ${res.data.conversations?.length || 0} conversations`);
        } catch (error) {
            logTest('GET /api/conversations', false, error.response?.data?.message || error.message);
        }
        await wait(1000);

        // Create Conversation
        try {
            const listRes = await authRequest('GET', '/api/user/list');
            const otherUser = listRes.data.users?.find(u => (u._id || u.id) !== userId);

            if (otherUser) {
                const res = await authRequest('POST', '/api/conversations', {
                    participantId: otherUser._id || otherUser.id
                });
                conversationId = res.data.conversation?._id;
                logTest('POST /api/conversations', res.status === 201, `Created: ${conversationId}`);
            } else {
                logTest('POST /api/conversations', false, 'No other user found');
            }
        } catch (error) {
            logTest('POST /api/conversations', false, error.response?.data?.message || error.message);
        }
        await wait(1000);
    }

    // ========== MESSAGE ENDPOINTS ==========
    console.log('\n📨 Testing Message Endpoints...');

    if (authToken && conversationId) {
        // Get Messages
        try {
            const res = await authRequest('GET', `/api/conversations/${conversationId}/messages`);
            logTest('GET /api/conversations/:id/messages', res.status === 200, `Found ${res.data.messages?.length || 0} messages`);
        } catch (error) {
            logTest('GET /api/conversations/:id/messages', false, error.response?.data?.message || error.message);
        }
        await wait(1000);

        // Send Message
        try {
            const res = await authRequest('POST', `/api/conversations/${conversationId}/messages`, {
                content: 'Test message from endpoint test'
            });
            logTest('POST /api/conversations/:id/messages', res.status === 201, 'Message sent');
        } catch (error) {
            logTest('POST /api/conversations/:id/messages', false, error.response?.data?.message || error.message);
        }
        await wait(1000);
    } else {
        logTest('GET /api/conversations/:id/messages', false, 'No auth token or conversation ID');
        logTest('POST /api/conversations/:id/messages', false, 'No auth token or conversation ID');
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
    await wait(500);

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
