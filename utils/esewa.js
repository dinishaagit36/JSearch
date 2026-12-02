const crypto = require('crypto');

// eSewa ePay v2 signs "name=value" pairs (in signed_field_names order) with HMAC-SHA256 -> base64.
function sign(fields, signedNames, secret) {
  const message = String(signedNames)
    .split(',')
    .map((n) => `${n}=${fields[n]}`)
    .join(',');
  return crypto.createHmac('sha256', secret).update(message).digest('base64');
}

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Verifies the signature on the data eSewa sends back to success_url.
function verify(data, secret) {
  const names = String((data && data.signed_field_names) || '');
  if (!names || !data.signature) return false;
  return safeEqual(sign(data, names, secret), data.signature);
}

module.exports = { sign, verify, safeEqual };
