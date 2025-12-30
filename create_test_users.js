/**
 * Create Test Users
 * Sets up test users in the database for endpoint testing
 */

const axios = require('axios');

const BASE_URL = process.env.API_URL || 'http://localhost:3000';

async function createTestUsers() {
    console.log('Creating test users...\n');

    const users = [
        { username: 'UserA', email: 'usera@example.com', password: 'password123' },
        { username: 'UserB', email: 'userb@example.com', password: 'password123' },
        { username: 'TestUser', email: 'testuser@example.com', password: 'password123' }
    ];

    for (const user of users) {
        try {
            const res = await axios.post(`${BASE_URL}/api/auth/register`, user);
            console.log(`✅ Created: ${user.username} (${user.email})`);
        } catch (error) {
            if (error.response?.status === 400 && error.response?.data?.message?.includes('zaten')) {
                console.log(`ℹ️  Already exists: ${user.username} (${user.email})`);
            } else {
                console.log(`❌ Failed to create ${user.username}: ${error.response?.data?.message || error.message}`);
            }
        }
    }

    console.log('\n✅ Test users ready!');
    console.log('You can now run: node test_endpoints.js');
}

createTestUsers().catch(error => {
    console.error('❌ Error:', error.message);
    process.exit(1);
});
