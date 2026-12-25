const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/smart_exam_placement',
  jwtSecret: process.env.JWT_SECRET || 'dev_insecure_change_me_smart_exam_secret_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  enableRewards: process.env.ENABLE_REWARDS !== 'false',
  enableLeaderboard: process.env.ENABLE_LEADERBOARD !== 'false',
  enableDemoPayments: process.env.ENABLE_DEMO_PAYMENTS !== 'false',
  codeExecutionUrl: process.env.CODE_EXECUTION_URL || '',
};

module.exports = env;
