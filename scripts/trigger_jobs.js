/**
 * Manual Job Trigger Script
 * Use this to run cron jobs immediately without waiting for the schedule
 * Usage: node scripts/trigger_jobs.js [planning|queue]
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { runMessagePlanningJob } = require('../src/jobs/messagePlanningJob');
const { runQueueWorkerJob } = require('../src/jobs/queueWorkerJob');
const { connectRabbitMQ } = require('../src/config/rabbitmq');
const { connectRedis } = require('../src/config/redis');

const trigger = async () => {
    const jobType = process.argv[2];

    if (!['planning', 'queue'].includes(jobType)) {
        console.error('Please specify a job to run: planning OR queue');
        console.error('Usage: node scripts/trigger_jobs.js planning');
        console.error('Usage: node scripts/trigger_jobs.js queue');
        process.exit(1);
    }

    try {
        console.log('Connecting to infrastructure...');
        // Connect to Mongo
        await mongoose.connect(process.env.MONGODB_URI);
        // Connect to RabbitMQ (needed for queue job)
        await connectRabbitMQ();
        // Connect to Redis (needed for some logic)
        await connectRedis();

        if (jobType === 'planning') {
            console.log('Running PLANNING Jobs...');
            const result = await runMessagePlanningJob();
            console.log('Result:', result);
        }

        if (jobType === 'queue') {
            console.log('Running QUEUE Worker...');
            const result = await runQueueWorkerJob();
            console.log('Result:', result);
        }

        console.log('Done.');
        process.exit(0);

    } catch (error) {
        console.error('Error running job:', error);
        process.exit(1);
    }
};

trigger();
