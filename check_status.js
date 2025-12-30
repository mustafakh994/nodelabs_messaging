const mongoose = require('mongoose');
require('dotenv').config();

const autoMessageSchema = new mongoose.Schema({
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    content: String,
    sendDate: Date,
    isQueued: Boolean,
    isSent: Boolean,
}, { timestamps: true });

const AutoMessage = mongoose.model('AutoMessage', autoMessageSchema);

async function checkMessages() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // Check the specific IDs found in logs
        const ids = ['69530a48f385ea207e86eb8e', '69530a48f385ea207e86eb8f'];
        const messages = await AutoMessage.find({ _id: { $in: ids } });

        console.log('--- Message Status Check ---');
        messages.forEach(msg => {
            console.log(`ID: ${msg._id}`);
            console.log(`  Is Queued: ${msg.isQueued}`);
            console.log(`  Is Sent: ${msg.isSent}`);
            console.log(`  CreatedAt: ${msg.createdAt}`);
            console.log('----------------------------');
        });

        // Also show total counts
        const total = await AutoMessage.countDocuments();
        const queued = await AutoMessage.countDocuments({ isQueued: true });
        const sent = await AutoMessage.countDocuments({ isSent: true });

        console.log(`Total AutoMessages: ${total}`);
        console.log(`Queued: ${queued}`);
        console.log(`Sent: ${sent}`);

        await mongoose.connection.close();
    } catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
}

checkMessages();
