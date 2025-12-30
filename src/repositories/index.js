/**
 * Repositories Index
 * Export all repository modules
 */

const userRepository = require('./userRepository');
const conversationRepository = require('./conversationRepository');
const messageRepository = require('./messageRepository');
const autoMessageRepository = require('./autoMessageRepository');

module.exports = {
    userRepository,
    conversationRepository,
    messageRepository,
    autoMessageRepository,
};
