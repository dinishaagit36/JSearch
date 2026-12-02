require('dotenv').config();
const config = require('./config');
const connectDB = require('./config/db');
const { createApp } = require('./app');

if (config.jwtSecret.length < 16) {
  console.error('JWT_SECRET is missing or too short. Copy .env.example to .env and set a long random value.');
  process.exit(1);
}

(async () => {
  await connectDB();
  console.log('MongoDB connected');

  // Hosts without a shell (e.g. Render free tier) can create the admin + demo data automatically.
  if (process.env.SEED_ON_START === 'true') await require('./scripts/seed').seed();

  createApp().listen(config.port, () => {
    console.log(`JSearch running at http://localhost:${config.port}  (payments: ${config.paymentMode}${config.demoMode ? ', DEMO MODE' : ''})`);
  });
})().catch((err) => {
  console.error('Could not start:', err.message);
  process.exit(1);
});
