/**
 * Fast Forward Messages Script
 * Updates pending AutoMessages to have a sendDate in the past
 * This allows the Queue Worker to pick them up immediately
 * Usage: node scripts/fast_forward_messages.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const AutoMessage = require('../src/models/AutoMessage');

const fastForward = async () => {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI);

        console.log('Finding pending messages...');
        const result = await AutoMessage.updateMany(
            { isQueued: false, isSent: false },
            { $set: { sendDate: new Date(Date.now() - 3600000) } } // Set to 2 hour ago
        );

        console.log(`Updated ${result.modifiedCount} messages to be due immediately.`);
        process.exit(0);
    } catch (error) {
        console.error('Error updating messages:', error);
        process.exit(1);
    }
};

fastForward();
