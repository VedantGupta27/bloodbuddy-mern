import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { dbStore } from '../db/store.js';
import {
  authenticateJwt,
  optionalJwt,
  projectPublicUser,
  requireAdmin,
  signUserJwt,
} from '../middleware/auth.js';
import {
  broadcastEmergencyRequest,
  escalateUnclaimedRequests,
  acceptBloodRequest,
  cancelBloodRequest,
  checkInDonorArrival,
  confirmDonationOutcome,
  emitRequestSync,
  toPublicRequest,
} from '../services/matchingService.js';
import { uploadSlipMiddleware, verifyHospitalSlipOcr } from '../services/ocrService.js';
import { SEEDED_HOSPITALS, seedDatabase } from '../seed.js';
import { calculateDistanceKm, encryptPhone, maskDisplayName } from '../utils/bloodCompatibility.js';
/** Forwards errors from async route handlers to Express (Express 4 does not do this itself). */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Builds a JSON rate limiter (per IP address). */
const limiter = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: message },
  });

// Per-IP limits. The per-account lock (5 wrong passwords -> 15 min) is handled inside the login route.
const loginLimiter = limiter(
  15 * 60 * 1000,
  30,
  'Too many sign-in attempts from this network. Please try again in a few minutes.',
);
const registerLimiter = limiter(
  60 * 60 * 1000,
  10,
  'Too many accounts created from this network. Please try again later.',
);
const demoLoginLimiter = limiter(15 * 60 * 1000, 100, 'Too many demo logins. Please slow down.');
const reportLimiter = limiter(60 * 60 * 1000, 20, 'Too many reports. Please try again later.');

/** Demo mode (default on) enables the one-click Demo Switcher for the fake @bloodbuddy.demo users. */
const isDemoMode = () => process.env.DEMO_MODE?.trim().toLowerCase() !== 'false';
const DEMO_EMAIL_DOMAIN = '@bloodbuddy.demo';

function lockedResponse(lockUntil) {
  return {
    code: 'ACCOUNT_LOCKED',
    lockedUntil: new Date(lockUntil).toISOString(),
    error:
      "Too many wrong password attempts. For your account's safety, sign-in is paused for 15 minutes. If you need blood urgently, you can register a new account with a different email and raise a request right away.",
  };
}

const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** True when this donor reached the hospital for this request but could not donate. */
function wasDeclinedBy(request, viewerId) {
  return Boolean(viewerId && (request.declinedDonors || []).includes(viewerId));
}

function sanitizeRequestForViewer(request, viewerId, viewerCoords) {
  const isSeeker = Boolean(viewerId && viewerId === request.seekerId);
  // Internal fields (declined donors, user reports) are never sent to browsers.
  const { declinedDonors: _declinedDonors, reports: _reports, ...publicRequest } = request;
  const distanceKm = viewerCoords
    ? calculateDistanceKm(viewerCoords, request.hospitalLocation.coordinates)
    : null;
  return {
    ...publicRequest,
    // Security Gate: Only the Seeker holds the verification QR token until scanned by Donor at Hospital
    verificationQrToken: isSeeker ? request.verificationQrToken : null,
    distanceKm,
  };
}

/**
 * Function: createApiRouter
 * Purpose: Builds all Blood Buddy REST API endpoints wired to Socket.io real-time broadcasts.
 */
export function createApiRouter(io) {
  const router = express.Router();

  /**
   * GET /api/config/public
   * Purpose: Exposes safe public client configuration (Google Maps browser key + seeded hospitals).
   */
  router.get('/config/public', (_req, res) => {
    const googleMapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({
      googleMapsApiKey,
      hospitals: SEEDED_HOSPITALS,
      demoMode: isDemoMode(),
    });
  });

  /**
   * GET /api/health
   * Purpose: Reports non-sensitive server and user-database mode status.
   */
  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const users = await dbStore.getUsers();
      res.json({
        ok: true,
        userDatabase: dbStore.isConnected() ? 'mongodb' : 'disconnected',
        mongoStatus: mongoose.STATES[mongoose.connection.readyState],
        usersCount: users.length,
      });
    }),
  );

  /**
   * POST /api/auth/register
   * Purpose: Registers a new user into MongoDB with encrypted phone, GeoJSON [lng, lat] point, and JWT token.
   */
  router.post('/auth/register', registerLimiter, async (req, res) => {
    try {
      const { name, email, password, phone, city, bloodGroup, lng, lat, isAvailable } = req.body;
      if (
        typeof name !== 'string' ||
        typeof email !== 'string' ||
        typeof password !== 'string' ||
        typeof phone !== 'string' ||
        typeof bloodGroup !== 'string' ||
        !name.trim() ||
        !email.trim() ||
        !password ||
        !phone.trim()
      ) {
        res
          .status(400)
          .json({ error: 'Name, email, password, phone, and blood group are required.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      if (!VALID_BLOOD_GROUPS.includes(bloodGroup)) {
        res.status(400).json({ error: 'Invalid blood group selection.' });
        return;
      }
      if (await dbStore.findUserByEmail(email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const safeCity = typeof city === 'string' && city.trim() ? city.trim() : 'Jabalpur';
      const parsedLng = typeof lng === 'number' && Number.isFinite(lng) ? lng : 79.9339;
      const parsedLat = typeof lat === 'number' && Number.isFinite(lat) ? lat : 23.1686;
      const user = await dbStore.insertUser({
        id: `user-${uuidv4().slice(0, 8)}`,
        name: name.trim(),
        maskedName: maskDisplayName(name, safeCity),
        email: email.trim().toLowerCase(),
        passwordHash,
        phoneEncrypted: encryptPhone(phone),
        city: safeCity,
        bloodGroup: bloodGroup,
        location: { type: 'Point', coordinates: [parsedLng, parsedLat] },
        isAvailable: isAvailable !== false,
        lastDonationDate: null,
        nextEligibleDate: new Date().toISOString(),
        honorPoints: 0,
        rank: 'Rookie',
        donationCount: 0,
        deferralReason: null,
        createdAt: new Date().toISOString(),
      });
      const token = signUserJwt(user);
      res.status(201).json({ token, user: projectPublicUser(user) });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to register user.',
      });
    }
  });

  /**
   * POST /api/auth/login
   * Purpose: Verifies credentials against MongoDB with bcrypt and returns a signed JWT + masked public profile.
   */
  router.post('/auth/login', loginLimiter, async (req, res) => {
    try {
      const { email, password } = req.body;
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const user = await dbStore.findUserByEmail(email);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      // Brute-force protection: while the account is locked, even the correct password is refused.
      if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
        res.status(429).json(lockedResponse(user.lockUntil));
        return;
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        const attempt = await dbStore.registerFailedLogin(user.id);
        if (attempt.locked) {
          res.status(429).json(lockedResponse(attempt.lockUntil));
          return;
        }
        const warning =
          attempt.attemptsLeft <= 2
            ? ` ${attempt.attemptsLeft} attempt${attempt.attemptsLeft === 1 ? '' : 's'} left before sign-in is paused for 15 minutes.`
            : '';
        res.status(401).json({ error: `Invalid email or password.${warning}` });
        return;
      }
      if (user.failedLoginAttempts > 0 || user.lockUntil) {
        await dbStore.clearFailedLogins(user.id);
      }
      const token = signUserJwt(user);
      res.json({ token, user: projectPublicUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
    }
  });

  /**
   * POST /api/auth/demo-login
   * Purpose: Enables one-click switching between seeded Seeker and Donor accounts for academic demos.
   */
  router.post('/auth/demo-login', demoLoginLimiter, async (req, res) => {
    try {
      // Only the fake seeded demo accounts can be entered without a password, and only in demo mode.
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!isDemoMode() || !email.endsWith(DEMO_EMAIL_DOMAIN)) {
        res.status(403).json({ error: 'Demo login is not available.' });
        return;
      }
      const user = await dbStore.findUserByEmail(email);
      if (!user) {
        res.status(404).json({ error: 'Demo user not found.' });
        return;
      }
      const token = signUserJwt(user);
      res.json({ token, user: projectPublicUser(user) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Demo login failed.' });
    }
  });

  /**
   * GET /api/auth/me
   * Purpose: Returns the authenticated user's profile, certificates, and matched/created requests.
   */
  router.get(
    '/auth/me',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const user = req.user;
      const certificates = await dbStore.getCertificatesByDonor(user.id);
      const activeMatches = (await dbStore.getRequests())
        .filter(
          (r) =>
            (r.seekerId === user.id || r.matchedDonorId === user.id) &&
            r.status !== 'EXPIRED' &&
            r.status !== 'CANCELLED',
        )
        .map((r) => sanitizeRequestForViewer(r, user.id, user.location.coordinates));
      res.json({
        user: projectPublicUser(user),
        certificates,
        activeMatches,
      });
    }),
  );

  /**
   * DELETE /api/auth/me
   * Purpose: Permanently deletes the authenticated user's own account record from MongoDB.
   */
  router.delete('/auth/me', authenticateJwt, async (req, res) => {
    try {
      const user = req.user;
      const deleted = await dbStore.deleteUser(user.id);
      if (!deleted) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete account.',
      });
    }
  });

  /**
   * PATCH /api/users/availability
   * Purpose: Updates donor availability toggle and browser GeoJSON [lng, lat] coordinates.
   */
  router.patch(
    '/users/availability',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const user = req.user;
      const { isAvailable, lng, lat } = req.body;
      const nextAvailable = typeof isAvailable === 'boolean' ? isAvailable : user.isAvailable;
      if (nextAvailable && new Date(user.nextEligibleDate).getTime() > Date.now()) {
        res.status(422).json({
          error:
            user.deferralReason ||
            'Cannot mark available during mandatory 90-day medical cooldown.',
        });
        return;
      }
      const nextCoords =
        typeof lng === 'number' && typeof lat === 'number' ? [lng, lat] : user.location.coordinates;
      const updated = await dbStore.updateUser(user.id, {
        isAvailable: nextAvailable,
        location: { type: 'Point', coordinates: nextCoords },
      });
      res.json({ user: updated ? projectPublicUser(updated) : projectPublicUser(user) });
    }),
  );

  /**
   * GET /api/requests
   * Purpose: Returns active & recent blood requests sorted newest-first with viewer-relative distances.
   */
  router.get(
    '/requests',
    optionalJwt,
    asyncHandler(async (req, res) => {
      const viewer = req.user;
      const lngParam = Number(req.query.lng);
      const latParam = Number(req.query.lat);
      const viewerCoords =
        !Number.isNaN(lngParam) && !Number.isNaN(latParam)
          ? [lngParam, latParam]
          : viewer?.location.coordinates;
      // A donor who was declined at the hospital never sees that request again.
      const requests = (await dbStore.getRequests())
        .filter((r) => !wasDeclinedBy(r, viewer?.id))
        .map((r) => sanitizeRequestForViewer(r, viewer?.id, viewerCoords));
      res.json({ requests });
    }),
  );

  /**
   * GET /api/requests/:id
   * Purpose: Returns a single emergency request along with ephemeral chat history if authorized.
   */
  router.get(
    '/requests/:id',
    optionalJwt,
    asyncHandler(async (req, res) => {
      const request = await dbStore.findRequestById(req.params.id);
      if (!request) {
        res.status(404).json({ error: 'Emergency blood request not found.' });
        return;
      }
      const viewer = req.user;
      if (wasDeclinedBy(request, viewer?.id)) {
        res.status(404).json({ error: 'Emergency blood request not found.' });
        return;
      }
      const isParticipant = Boolean(
        viewer && (viewer.id === request.seekerId || viewer.id === request.matchedDonorId),
      );
      const chat = isParticipant ? await dbStore.getOrCreateChat(request.id) : null;
      const certificate = (await dbStore.findCertificateByRequest(request.id)) || null;
      res.json({
        request: sanitizeRequestForViewer(request, viewer?.id, viewer?.location.coordinates),
        chat,
        certificate,
      });
    }),
  );

  /**
   * POST /api/requests
   * Purpose: Creates an emergency blood request, runs Tesseract.js OCR on the hospital slip,
   *          and dispatches real-time 2 km geospatial + simulated SMS alerts.
   */
  router.post(
    '/requests',
    authenticateJwt,
    uploadSlipMiddleware.single('requisitionSlip'),
    async (req, res) => {
      try {
        const seeker = req.user;
        const { patientName, requiredBloodGroup, unitsNeeded, hospitalName, lng, lat } = req.body;
        if (!patientName || !requiredBloodGroup || !hospitalName) {
          res.status(400).json({
            error: 'Patient name, required blood group, and hospital name are required.',
          });
          return;
        }
        const bloodGroup = requiredBloodGroup;
        if (!VALID_BLOOD_GROUPS.includes(bloodGroup)) {
          res.status(400).json({ error: 'Invalid blood group.' });
          return;
        }
        const parsedLng = Number(lng);
        const parsedLat = Number(lat);
        const coords = [
          Number.isNaN(parsedLng) ? 79.9334 : parsedLng,
          Number.isNaN(parsedLat) ? 23.1687 : parsedLat,
        ];
        let requisitionSlipUrl = null;
        let ocrExtractedText = 'No requisition slip uploaded.';
        let ocrMatchedKeywords = [];
        let isSlipVerified = false;
        if (req.file) {
          requisitionSlipUrl = `/uploads/${req.file.filename}`;
          const ocrResult = await verifyHospitalSlipOcr(req.file.path, bloodGroup);
          ocrExtractedText = ocrResult.ocrExtractedText;
          ocrMatchedKeywords = ocrResult.matchedKeywords;
          isSlipVerified = ocrResult.isSlipVerified;
        }
        const created = await dbStore.insertRequest({
          id: `req-${uuidv4().slice(0, 8)}`,
          seekerId: seeker.id,
          seekerMaskedName: seeker.maskedName,
          patientName: patientName.trim(),
          requiredBloodGroup: bloodGroup,
          compatibleGroupsExpanded: false,
          compatibleGroupsUsed: [bloodGroup],
          unitsNeeded: Math.max(1, Math.min(6, Number(unitsNeeded) || 1)),
          hospitalName: hospitalName.trim(),
          hospitalLocation: { type: 'Point', coordinates: coords },
          requisitionSlipUrl,
          ocrExtractedText,
          ocrMatchedKeywords,
          isSlipVerified,
          searchRadiusKm: 2,
          status: 'ACTIVE',
          trackingStage: 'BROADCASTED',
          matchedDonorId: null,
          matchedDonorMaskedName: null,
          matchedDonorLocation: null,
          verificationQrToken: null,
          notifiedDonors: [],
          viewingDonorsCount: 0,
          createdAt: new Date().toISOString(),
          completedAt: null,
        });
        const broadcasted = await broadcastEmergencyRequest(io, created);
        res.status(201).json({
          request: sanitizeRequestForViewer(broadcasted, seeker.id, coords),
        });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to create blood request.',
        });
      }
    },
  );

  /**
   * POST /api/requests/:id/escalate
   * Purpose: Escalates an active request to the next proximity tier (2km -> 5km -> 10km + compatible blood groups).
   */
  router.post(
    '/requests/:id/escalate',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const existing = await dbStore.findRequestById(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      const escalated = await escalateUnclaimedRequests(io, existing.id);
      const latest = escalated[0] || (await dbStore.findRequestById(existing.id));
      res.json({
        request: sanitizeRequestForViewer(latest, req.user?.id, req.user?.location.coordinates),
        escalated: escalated.length > 0,
      });
    }),
  );

  /**
   * POST /api/requests/:id/respond
   * Purpose: Evaluates the 4-question Vetting Bot and locks donor match if medically cleared.
   */
  router.post(
    '/requests/:id/respond',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const donor = req.user;
      const answers = req.body;
      const result = await acceptBloodRequest(io, req.params.id, donor, answers);
      if (!result.ok) {
        res.status(result.status).json({
          error: result.error,
          deferral: result.deferral,
        });
        return;
      }
      res.json({
        request: sanitizeRequestForViewer(result.request, donor.id, donor.location.coordinates),
      });
    }),
  );

  /**
   * POST /api/requests/:id/cancel
   * Purpose: Allows the authenticated seeker to cancel an active or donor-accepted blood request.
   */
  router.post(
    '/requests/:id/cancel',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const result = await cancelBloodRequest(io, req.params.id, req.user.id);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({
        request: sanitizeRequestForViewer(
          result.request,
          req.user.id,
          req.user.location.coordinates,
        ),
      });
    }),
  );

  /**
   * POST /api/requests/:id/en-route
   * Purpose: Transitions Live Match Room status to EN_ROUTE and updates donor coordinates.
   */
  router.post(
    '/requests/:id/en-route',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const request = await dbStore.findRequestById(req.params.id);
      if (!request) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      if (request.status !== 'DONOR_ACCEPTED') {
        res.status(409).json({ error: 'Request is no longer active for en-route updates.' });
        return;
      }
      if (request.matchedDonorId !== req.user.id) {
        res.status(403).json({ error: 'Only the matched donor can update en-route status.' });
        return;
      }
      if (request.trackingStage === 'ARRIVED') {
        res.json({
          request: sanitizeRequestForViewer(request, req.user.id, req.user.location.coordinates),
        });
        return;
      }
      const { lng, lat } = req.body;
      const nextLocation =
        typeof lng === 'number' && typeof lat === 'number'
          ? { type: 'Point', coordinates: [lng, lat] }
          : request.matchedDonorLocation;
      const updated = await dbStore.updateRequest(request.id, {
        trackingStage: 'EN_ROUTE',
        matchedDonorLocation: nextLocation,
      });
      if (updated) {
        emitRequestSync(io, updated);
      }
      res.json({
        request: sanitizeRequestForViewer(updated, req.user.id, req.user.location.coordinates),
      });
    }),
  );

  /**
   * POST /api/requests/:id/verify-qr
   * Purpose: Donor check-in. Validates the Hospital QR token and marks the donor as ARRIVED.
   *          Points, cooldown and certificate come later, from confirm-outcome.
   */
  router.post(
    '/requests/:id/verify-qr',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const { qrToken } = req.body;
      if (typeof qrToken !== 'string' || !qrToken.trim()) {
        res.status(400).json({ error: 'QR verification token is required.' });
        return;
      }
      const result = await checkInDonorArrival(io, req.params.id, req.user.id, qrToken);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json(result);
    }),
  );

  /**
   * POST /api/requests/:id/confirm-outcome
   * Purpose: After the donor has checked in, the seeker records the result:
   *          { outcome: "DONATED" } -> +100 points, 90-day cooldown, certificate
   *          { outcome: "UNABLE", reason } -> request reopens, donor gets nothing and is excluded
   */
  router.post(
    '/requests/:id/confirm-outcome',
    authenticateJwt,
    asyncHandler(async (req, res) => {
      const { outcome, reason } = req.body;
      const result = await confirmDonationOutcome(io, req.params.id, req.user.id, outcome, reason);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json(result);
    }),
  );

  /**
   * GET /api/leaderboard
   * Purpose: Returns privacy-masked community donor rankings (never exposes email, phone, or full surname).
   */
  router.get(
    '/leaderboard',
    asyncHandler(async (_req, res) => {
      const allUsers = await dbStore.getUsers();
      const users = allUsers
        .filter((u) => u.honorPoints > 0 || u.donationCount > 0)
        .sort((a, b) => b.honorPoints - a.honorPoints)
        .map((u, idx) => ({
          position: idx + 1,
          id: u.id,
          maskedName: u.maskedName,
          bloodGroup: u.bloodGroup,
          city: u.city,
          honorPoints: u.honorPoints,
          rank: u.rank,
          donationCount: u.donationCount,
        }));
      res.json({ leaderboard: users });
    }),
  );

  /**
   * POST /api/requests/:id/report
   * Purpose: A signed-in user flags a request they believe is fake. Only the admin can see reports.
   */
  router.post(
    '/requests/:id/report',
    authenticateJwt,
    reportLimiter,
    asyncHandler(async (req, res) => {
      const request = await dbStore.findRequestById(req.params.id);
      if (!request) {
        res.status(404).json({ error: 'Emergency blood request not found.' });
        return;
      }
      if (request.seekerId === req.user.id) {
        res.status(403).json({ error: 'You cannot report your own request.' });
        return;
      }
      if (request.status !== 'ACTIVE' && request.status !== 'DONOR_ACCEPTED') {
        res.status(400).json({ error: 'Only open requests can be reported.' });
        return;
      }
      const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
      if (reason.length < 3 || reason.length > 200) {
        res.status(400).json({ error: 'Please describe the problem in 3 to 200 characters.' });
        return;
      }
      const updated = await dbStore.addReport(request.id, {
        reporterId: req.user.id,
        reason,
        createdAt: new Date().toISOString(),
      });
      if (!updated) {
        res.status(409).json({ error: 'You have already reported this request.' });
        return;
      }
      res.status(201).json({ message: 'Thank you. The admin will review this request.' });
    }),
  );

  /**
   * GET /api/admin/reports  (ADMIN ONLY)
   * Purpose: Lists requests that users have reported, with the reasons (reporter identity is not shown).
   */
  router.get(
    '/admin/reports',
    authenticateJwt,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const reported = await dbStore.getReportedRequests();
      res.json({
        requests: reported.map((r) => ({
          ...toPublicRequest(r),
          reports: r.reports.map(({ reason, createdAt }) => ({ reason, createdAt })),
        })),
      });
    }),
  );

  /** POST /api/admin/requests/:id/dismiss-reports  (ADMIN ONLY): keeps the request, clears its reports. */
  router.post(
    '/admin/requests/:id/dismiss-reports',
    authenticateJwt,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const updated = await dbStore.dismissReports(req.params.id);
      if (!updated) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      res.json({ ok: true });
    }),
  );

  /** POST /api/admin/requests/:id/cancel  (ADMIN ONLY): cancels a reported request on the seeker's behalf. */
  router.post(
    '/admin/requests/:id/cancel',
    authenticateJwt,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const request = await dbStore.findRequestById(req.params.id);
      if (!request) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      const result = await cancelBloodRequest(io, request.id, request.seekerId);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      await dbStore.dismissReports(request.id);
      res.json({ ok: true });
    }),
  );

  /**
   * POST /api/seed/reset  (ADMIN ONLY)
   * Purpose: Re-seeds the workspace with clean Jabalpur hospitals, 8 donors, and 2 active emergencies.
   */
  router.post(
    '/seed/reset',
    authenticateJwt,
    requireAdmin,
    asyncHandler(async (_req, res) => {
      // Replaces demo users + all requests; real registered accounts (incl. the admin) are kept.
      const seeded = await seedDatabase(true, { keepRealUsers: true });
      io.emit('feed_reset');
      res.json({
        message: 'Demo dataset reset successfully.',
        usersCount: seeded.users.length,
        requestsCount: seeded.bloodRequests.length,
      });
    }),
  );
  return router;
}
