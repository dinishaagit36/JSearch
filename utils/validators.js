const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const normalizePhone = (v) => String(v ?? '').replace(/[\s-]/g, '');
const isEmail = (v) => {
  const s = String(v ?? '').trim();
  return s.length <= 150 && EMAIL_RE.test(s);
};
const isPhone = (v) => /^\+?\d{7,15}$/.test(normalizePhone(v));

// Returns an error message, or null when the password is acceptable.
function passwordProblem(p) {
  const s = String(p ?? '');
  if (s.length < 8) return 'Password must be at least 8 characters';
  if (s.length > 72) return 'Password is too long (max 72 characters)';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Password must contain at least one letter and one number';
  return null;
}

module.exports = { isEmail, isPhone, normalizePhone, passwordProblem };
