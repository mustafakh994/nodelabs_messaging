/**
 * Test Sentry Error with Explicit Flush
 */

const Sentry = require('@sentry/node');

// Initialize Sentry
Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
});

console.log('🔥 Sending test error to Sentry...');

// Send a test exception
Sentry.captureException(new Error('🚨 REAL ERROR TEST - Check Sentry Dashboard Now!'), {
    tags: {
        test: 'real_error',
        timestamp: Date.now()
    },
    level: 'error'
});

console.log('⏳ Flushing Sentry queue...');

// Explicitly flush to ensure it's sent immediately
Sentry.flush(5000).then(() => {
    console.log('✅ Error successfully sent to Sentry!');
    console.log('📊 Go to: https://sentry.io');
    console.log('   Look for: "🚨 REAL ERROR TEST - Check Sentry Dashboard Now!"');
    process.exit(0);
}).catch(err => {
    console.error('❌ Failed to send to Sentry:', err);
    process.exit(1);
});
