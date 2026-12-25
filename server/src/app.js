const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const env = require('./config/env');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const questionRoutes = require('./routes/questionRoutes');
const practiceRoutes = require('./routes/practiceRoutes');
const companyMockRoutes = require('./routes/companyMockRoutes');
const examRoutes = require('./routes/examRoutes');
const resultAnalyticsRoutes = require('./routes/resultAnalyticsRoutes');
const jobSubscriptionRoutes = require('./routes/jobSubscriptionRoutes');
const streakRoutes = require('./routes/streakRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const codingRoutes = require('./routes/codingRoutes');
const capgeminiRoutes = require('./routes/capgeminiRoutes');

const app = express();

// Security middleware (Section 13)
app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv === 'development') {
  app.use(morgan('dev'));
}

// Rate limiting (Section 13 #71)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 10000 : 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.', code: 'RATE_LIMITED' },
});
app.use('/api', apiLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    service: 'Smart Online Examination & Placement Preparation API',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes (Section 11)
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api', categoryRoutes); // /categories, /topics
app.use('/api/questions', questionRoutes);
app.use('/api/practice', practiceRoutes);
app.use('/api', companyMockRoutes); // /companies, /mock-tests, /mock-attempts
app.use('/api', examRoutes); // /exams, /exam-attempts
app.use('/api', resultAnalyticsRoutes); // /results, /analytics
app.use('/api', jobSubscriptionRoutes); // /subscriptions, /payments, /rewards
app.use('/api/streaks', streakRoutes);
app.use('/api/coding', codingRoutes);
app.use('/api/capgemini', capgeminiRoutes);
app.use('/api', notificationRoutes); // /notifications, /audit-logs

app.use(notFound);
app.use(errorHandler);

module.exports = app;
