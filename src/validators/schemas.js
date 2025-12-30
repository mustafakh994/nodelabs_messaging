const Joi = require('joi');
const mongoose = require('mongoose');

/**
 * Custom validation for MongoDB ObjectId
 */
const objectId = Joi.string().custom((value, helpers) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        return helpers.error('any.invalid');
    }
    return value;
}, 'ObjectId validation');

/**
 * Auth validation schemas
 */
const authSchemas = {
    register: Joi.object({
        body: Joi.object({
            username: Joi.string().alphanum().min(3).max(30).required()
                .messages({
                    'string.min': 'Username must be at least 3 characters',
                    'string.max': 'Username cannot exceed 30 characters',
                    'string.alphanum': 'Username must only contain alphanumeric characters',
                }),
            email: Joi.string().email().required()
                .messages({
                    'string.email': 'Please provide a valid email',
                }),
            password: Joi.string().min(6).required()
                .messages({
                    'string.min': 'Password must be at least 6 characters',
                }),
        })
    }),

    login: Joi.object({
        body: Joi.object({
            email: Joi.string().email().required(),
            password: Joi.string().required(),
        })
    }),

    refresh: Joi.object({
        body: Joi.object({
            refreshToken: Joi.string().required(),
        })
    }),
};

/**
 * Conversation validation schemas
 */
const conversationSchemas = {
    create: Joi.object({
        body: Joi.object({
            participantId: objectId.required()
                .messages({
                    'any.invalid': 'Invalid participant ID',
                }),
        })
    }),

    params: Joi.object({
        params: Joi.object({
            id: objectId.required()
                .messages({
                    'any.invalid': 'Invalid conversation ID',
                }),
        })
    }),
};

/**
 * Message validation schemas
 */
const messageSchemas = {
    send: Joi.object({
        body: Joi.object({
            content: Joi.string().min(1).max(5000).required()
                .messages({
                    'string.min': 'Message content is required',
                    'string.max': 'Message cannot exceed 5000 characters',
                }),
        })
    }),

    update: Joi.object({
        body: Joi.object({
            content: Joi.string().min(1).max(5000).required()
                .messages({
                    'string.min': 'Message content is required',
                    'string.max': 'Message cannot exceed 5000 characters',
                }),
        })
    }),

    params: Joi.object({
        params: Joi.object({
            id: objectId.required()
                .messages({
                    'any.invalid': 'Invalid message ID',
                }),
        })
    }),
};

/**
 * Query validation schemas
 */
const querySchemas = {
    pagination: Joi.object({
        query: Joi.object({
            page: Joi.number().integer().min(1).default(1),
            limit: Joi.number().integer().min(1).max(100).default(20),
        })
    }),
};

module.exports = {
    authSchemas,
    conversationSchemas,
    messageSchemas,
    querySchemas,
};
