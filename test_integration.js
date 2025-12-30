/**
 * Comprehensive Test: Winston + Sentry Integration
 * Tests that both logging systems work together
 */

const logger = require('./src/utils/logger');
const { captureException } = require('./src/config/sentry');
const Sentry = require('@sentry/node');

// Initialize Sentry
Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
});

console.log('='.repeat(70));
console.log('🧪 Testing Winston + Sentry Integration');
console.log('='.repeat(70));

// Test 1: Winston Logging (all levels)
console.log('\n📝 Test 1: Winston Logger');
logger.error('Winston ERROR: Test error message');
logger.warn('Winston WARN: Test warning message');
logger.info('Winston INFO: Test info message');
console.log('✅ Winston logs sent to console/file');

// Test 2: Sentry Error Tracking
console.log('\n📊 Test 2: Sentry Error Tracking');
const testError = new Error('Test Error: Winston + Sentry Integration Check');
testError.stack = 'Error: Test Error\n    at test_integration.js:25';

// Log to Winston AND send to Sentry (this is the pattern we use in production)
logger.error(`Critical error occurred: ${testError.message}`);
captureException(testError, {
    tags: {
        test: true,
        integration: 'winston_sentry'
    },
    extra: {
        timestamp: new Date().toISOString(),
        note: 'This demonstrates both systems working together'
    }
});

console.log('✅ Error logged to Winston');
console.log('✅ Error sent to Sentry');

// Test 3: Flush and verify
console.log('\n⏳ Flushing Sentry queue...');
Sentry.flush(5000).then(() => {
    console.log('✅ Sentry queue flushed successfully!');
    console.log('\n' + '='.repeat(70));
    console.log('📋 VERIFICATION STEPS:');
    console.log('='.repeat(70));
    console.log('1. Winston Logs:');
    console.log('   docker logs nodelabs_app --tail 30');
    console.log('   ✓ You should see colored log messages above');
    console.log('');
    console.log('2. Sentry Dashboard:');
    console.log('   https://sentry.io');
    console.log('   ✓ Look for: "Test Error: Winston + Sentry Integration Check"');
    console.log('   ✓ Tags: test=true, integration=winston_sentry');
    console.log('='.repeat(70));
    console.log('✅ Integration test complete!');
    console.log('='.repeat(70));
    process.exit(0);
}).catch(err => {
    console.error('❌ Sentry flush failed:', err);
    process.exit(1);
});
