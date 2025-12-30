/**
 * Test Winston Logger
 * Verifies all log levels are working correctly
 */

const logger = require('./src/utils/logger');

console.log('='.repeat(60));
console.log('Testing Winston Logger - All Levels');
console.log('='.repeat(60));

// Test all log levels
logger.error('🔴 ERROR: This is a test error message');
logger.warn('🟡 WARN: This is a test warning message');
logger.info('🔵 INFO: This is a test info message');
logger.debug('🟣 DEBUG: This is a test debug message');

console.log('='.repeat(60));
console.log('✅ All log levels tested!');
console.log('📁 Check logs in Docker:');
console.log('   docker logs nodelabs_app --tail 20');
console.log('='.repeat(60));
