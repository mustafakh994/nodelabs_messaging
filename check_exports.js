
try {
    const conversationController = require('./src/api/controllers/conversationController');
    console.log('Conversation Controller:', conversationController);
    console.log('createOrGetConversation type:', typeof conversationController.createOrGetConversation);
} catch (error) {
    console.error('Error requiring controller:', error);
}
