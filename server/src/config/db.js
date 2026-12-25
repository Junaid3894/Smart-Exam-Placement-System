const mongoose = require('mongoose');
const env = require('./env');

async function connectDB(uri = env.mongoUri) {
  if (!uri) {
    throw new Error('[DB] MongoDB URI is missing.');
  }

  mongoose.set('strictQuery', true);

  try {
    console.log('[DB] Connecting to MongoDB Atlas...');

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 20000,
      socketTimeoutMS: 45000,
      family: 4,
    });

    console.log(
      `[DB] Connected successfully: ${mongoose.connection.host}/${mongoose.connection.name}`
    );

    return mongoose.connection;
  } catch (err) {
    console.error(`[DB] MongoDB connection failed: ${err.message}`);
    const details = Array.from(err.reason?.servers?.values?.() || [])
      .map((s) => s.error?.message)
      .filter(Boolean)
      .join(' | ');
    if (/SSL alert number 80|tlsv1 alert internal error/i.test(details || err.message)) {
      console.error(
        '[DB] Cause: MongoDB Atlas rejected this IP address (SSL alert 80). Go to Atlas -> Network Access -> Add IP Address -> Add Current IP Address (or 0.0.0.0/0 for demos).'
      );
    }
    throw err;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[DB] MongoDB disconnected.');
  }
}

module.exports = {
  connectDB,
  disconnectDB,
};