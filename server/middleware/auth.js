import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { dbStore } from '../db/store.js';
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length > 0
    ? process.env.JWT_SECRET
    : crypto.randomBytes(32).toString('hex');

/**
 * Function: signUserJwt
 * Purpose: Issues a signed 7-day JWT containing minimal subject claims (id, email, bloodGroup).
 * Security Note: Excludes phone numbers and password hashes from the JWT payload.
 */
export function signUserJwt(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      bloodGroup: user.bloodGroup,
    },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

/**
 * Function: projectPublicUser
 * Purpose: Strips sensitive fields (passwordHash, phoneEncrypted) before returning a user profile.
 * Privacy Gate: Guarantees phone numbers are never serialized to client responses.
 */
export function projectPublicUser(user) {
  const {
    passwordHash: _pw,
    phoneEncrypted: _ph,
    failedLoginAttempts: _fa,
    lockUntil: _lu,
    ...rest
  } = user;
  if ('_id' in rest) {
    delete rest._id;
  }
  return { ...rest, isAdmin: isAdminUser(user) };
}

/**
 * Function: isAdminUser
 * Purpose: The single admin is whoever signs in with the email in ADMIN_EMAIL (server/.env).
 *          If ADMIN_EMAIL is empty, nobody is admin.
 */
export function isAdminUser(user) {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(adminEmail && user?.email && user.email.toLowerCase() === adminEmail);
}

/** Express middleware: run after authenticateJwt. Only the admin account may continue. */
export function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    res.status(403).json({ error: 'Admin access only.' });
    return;
  }
  next();
}

/**
 * Function: authenticateJwt
 * Purpose: Express middleware verifying Bearer JWT authorization headers and hydrating req.user.
 */
export async function authenticateJwt(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded.sub) {
      res.status(401).json({ error: 'Invalid token payload.' });
      return;
    }
    const user = await dbStore.findUserById(decoded.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

/**
 * Function: optionalJwt
 * Purpose: Attaches req.user when a valid Bearer token is present, without blocking anonymous read routes.
 */
export async function optionalJwt(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (decoded.sub) {
        req.user = await dbStore.findUserById(decoded.sub);
      }
    } catch {
      // Ignore invalid optional token
    }
  }
  next();
}
