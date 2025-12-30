require('dotenv').config();
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const fs = require('fs');

// Default secret if not in env
const JWT_SECRET = process.env.JWT_SECRET || 'super-gizli-jwt-anahtari-uretimde-degistirin';
console.log('Using Secret:', JWT_SECRET === 'super-gizli-jwt-anahtari-uretimde-degistirin' ? 'DEFAULT' : 'FROM ENV (Len: ' + JWT_SECRET.length + ')');

const generate = async () => {
    // Connect to DB to get a real user
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/nodelabs_messaging');

    // Find the first user
    const User = mongoose.connection.collection('users');
    const user = await User.findOne({}); // Get ANY user

    if (!user) {
        console.error('No users found in DB. Run the seeder first!');
        process.exit(1);
    }

    const token = jwt.sign(
        {
            userId: user._id.toString(),
            email: user.email,
            username: user.username
        },
        JWT_SECRET,
        { expiresIn: '1d' }
    );

    console.log('\n---TOKEN_START---');
    console.log(token);
    console.log('---TOKEN_END---');

    fs.writeFileSync('token_result.txt', token);
    console.log('Token written to token_result.txt');

    console.log(`User: ${user.username} (${user._id})`);

    process.exit(0);
};

generate().catch(console.error);
