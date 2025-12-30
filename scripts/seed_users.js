/**
 * Seed Users Script
 * Creates a few dummy users to enable manual testing of pairing logic
 * Usage: node scripts/seed_users.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/User');

const seedDocs = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI);

        const users = [
            { username: 'alice', email: 'alice@example.com', password: 'password123' },
            { username: 'bob', email: 'bob@example.com', password: 'password123' },
            { username: 'charlie', email: 'charlie@example.com', password: 'password123' },
            { username: 'dave', email: 'dave@example.com', password: 'password123' },
        ];

        console.log('Seeding users...');
        for (const u of users) {
            // Check if exists
            const exists = await User.findOne({ email: u.email });
            if (!exists) {
                await User.create(u);
                console.log(`Created user: ${u.username}`);
            } else {
                console.log(`User already exists: ${u.username}`);
            }
        }

        console.log('Seeding complete.');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding users:', error);
        process.exit(1);
    }
};

seedDocs();
