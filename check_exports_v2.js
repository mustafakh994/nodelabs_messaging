
try {
    const conversationController = require('./src/api/controllers/conversationController');
    console.log('createOrGetConversation:', typeof conversationController.createOrGetConversation);

    const authMiddleware = require('./src/api/middlewares/authMiddleware');
    console.log('authMiddleware keys:', Object.keys(authMiddleware));
    console.log('authMiddleware.authMiddleware type:', typeof authMiddleware.authMiddleware);

    const validator = require('./src/api/middlewares/validator');
    console.log('validator keys:', Object.keys(validator));
    console.log('validator.validate type:', typeof validator.validate);

    const schemas = require('./src/validators/schemas');
    console.log('conversationSchemas:', typeof schemas.conversationSchemas);
    if (schemas.conversationSchemas) {
        console.log('conversationSchemas.create:', typeof schemas.conversationSchemas.create);
    }
} catch (error) {
    console.error('Error:', error);
}
