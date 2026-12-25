const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'campussplit_jwt_secret_default_key_2026';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.warn(
    '[AUTH] WARNING: JWT_SECRET environment variable is not set in production! ' +
      'Sessions will break across restarts if a generated secret changes.'
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: 'Access token required. Please log in.',
      code: 'TOKEN_MISSING',
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      const isExpired = err.name === 'TokenExpiredError';
      console.warn(
        `[AUTH] Token rejected (${isExpired ? 'expired' : 'invalid'}) on ${req.method} ${req.originalUrl}`
      );
      // Return 401 so clients cleanly detect expired/invalid JWT and redirect to login
      return res.status(401).json({
        error: isExpired
          ? 'Your session has expired. Please log in again.'
          : 'Invalid session. Please log in again.',
        code: isExpired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID',
      });
    }
    req.user = user;
    next();
  });
}

module.exports = {
  authenticateToken,
  JWT_SECRET,
};
