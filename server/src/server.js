const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function start() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`[Server] Running on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    console.error('[Server] Tip: Ensure MongoDB is running or set MONGODB_URI in server/.env (e.g. MongoDB Atlas).');
    process.exit(1);
  }
}

start();
