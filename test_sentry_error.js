/**
 * Test Sentry Error Tracking
 * This script throws a real error to verify Sentry integration
 */

const { captureException } = require('./src/config/sentry');
const Sentry = require('@sentry/node');

// Initialize Sentry
Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
});

console.log('🔥 Triggering test error for Sentry...');

// Create a realistic error
const testError = new Error('TEST ERROR: Sentry Integration Test - Please ignore this error');
testError.stack = `Error: TEST ERROR: Sentry Integration Test
    at testSentryIntegration (test_sentry_error.js:15:20)
    at Object.<anonymous> (test_sentry_error.js:25:1)`;

// Add context
captureException(testError, {
    tags: {
        test: true,
        source: 'manual_test'
    },
    extra: {
        timestamp: new Date().toISOString(),
        message: 'This is a deliberate test error to verify Sentry is working'
    }
});

console.log('✅ Error sent to Sentry!');
console.log('📊 Check your Sentry dashboard: https://sentry.io');
console.log('   Project: o4510608913137664');
console.log('   Look for: "TEST ERROR: Sentry Integration Test"');

// Wait for Sentry to send the error
setTimeout(() => {
    console.log('✅ Test complete!');
    process.exit(0);
}, 2000);
