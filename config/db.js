const dns = require('dns');
const mongoose = require('mongoose');

// Some Wi-Fi networks / ISPs block the DNS "SRV" lookup that mongodb+srv:// addresses need
// (error: "querySrv ECONNREFUSED"). Use public DNS servers for this app only.
// Set USE_PUBLIC_DNS=false in .env to disable.
if (process.env.USE_PUBLIC_DNS !== 'false') dns.setServers(['8.8.8.8', '1.1.1.1']);

module.exports = async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
};