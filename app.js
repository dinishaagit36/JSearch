// Builds the Express app. Kept separate from server.js so tests can start it without opening a port.
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const config = require('./config');
const constants = require('./config/constants');
const { loadUser } = require('./middleware/auth');

function createApp() {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1); // running behind a host like Render

  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:'],
          objectSrc: ["'none'"],
          // The payment page submits a form to eSewa.
          formAction: ["'self'", 'https://rc-epay.esewa.com.np', 'https://epay.esewa.com.np'],
          upgradeInsecureRequests: config.isProd ? [] : null,
        },
      },
    })
  );
  app.use(express.json({ limit: '200kb' }));
  app.use(cookieParser());

  // ---------- API ----------
  const api = express.Router();
  api.use(loadUser);

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.authRateLimit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in a few minutes.' },
  });
  api.use('/auth/login', authLimiter);
  api.use('/auth/register', authLimiter);

  api.get('/config', (req, res) =>
    res.json({
      fees: config.fees,
      paymentMode: config.paymentMode,
      demoMode: config.demoMode,
      demoAccounts: config.demoMode ? config.demoAccounts : [],
      categories: constants.CATEGORIES,
      jobTypes: constants.JOB_TYPES,
      levels: constants.LEVELS,
      education: constants.EDUCATION,
      companySizes: constants.COMPANY_SIZES,
      availability: constants.AVAILABILITY,
    })
  );
  api.get('/health', (req, res) => res.json({ ok: true }));
  api.use('/auth', require('./routes/auth'));
  api.use('/profile', require('./routes/profile'));
  api.use('/files', require('./routes/files'));
  api.use('/jobs', require('./routes/jobs'));
  api.use('/companies', require('./routes/companies'));
  api.use('/applications', require('./routes/applications'));
  api.use('/payments', require('./routes/payments'));
  api.use('/admin', require('./routes/admin'));
  api.use((req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', api);

  // ---------- static site ----------
  const publicDir = path.join(__dirname, 'public');
  app.use(express.static(publicDir, { extensions: ['html'], maxAge: config.isProd ? '1h' : 0 }));
  app.use((req, res) => res.status(404).sendFile(path.join(publicDir, '404.html')));

  // ---------- error handler ----------
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    let status = err.status || 500;
    let message = err.message;

    if (err.name === 'MulterError') {
      status = 400;
      message = err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be 5 MB or smaller' : 'Invalid file upload';
    } else if (err.name === 'ValidationError') {
      status = 400;
      message = Object.values(err.errors).map((e) => e.message).join('. ');
    } else if (err.code === 11000) {
      status = 409;
      message = 'That record already exists';
    } else if (err.name === 'CastError') {
      status = 400;
      message = 'Invalid value';
    } else if (err.type === 'entity.parse.failed') {
      status = 400;
      message = 'Invalid JSON body';
    } else if (err.type === 'entity.too.large') {
      status = 413;
      message = 'Request is too large';
    }

    if (status >= 500) {
      if (!config.isTest) console.error(err);
      message = 'Something went wrong on our side. Please try again.';
    }
    res.status(status).json({ error: message, ...(err.code === 'PROFILE_INCOMPLETE' ? { code: err.code } : {}) });
  });

  return app;
}

module.exports = { createApp };
