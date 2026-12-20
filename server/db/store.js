import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { EphemeralChat } from '../models/EphemeralChat.js';
import { Certificate } from '../models/Certificate.js';
import { calculateDistanceKm } from '../utils/bloodCompatibility.js';

/**
 * Turns a lean Mongo document into the plain JSON shape the API and frontend use:
 * drops _id/__v and converts every Date to an ISO string.
 */
function plain(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (key === '_id' || key === '__v') continue;
      out[key] = plain(val);
    }
    return out;
  }
  return value;
}

const clean = (doc) => (doc ? plain(doc) : undefined);

const normalizeId = (id) => (typeof id === 'string' && id.trim() ? id.trim() : null);

/**
 * dbStore: the single data-access layer used by routes, services and sockets.
 * Every method is async and returns plain objects (not Mongoose documents),
 * so the rest of the code never has to know it is talking to MongoDB.
 */
export const dbStore = {
  isConnected() {
    return mongoose.connection.readyState === 1;
  },

  /* ---------------------------------- Users ---------------------------------- */

  async isEmpty() {
    return (await User.estimatedDocumentCount()) === 0;
  },

  async getUsers() {
    return (await User.find().lean()).map(plain);
  },

  async findUserById(id) {
    const key = normalizeId(id);
    if (!key) return undefined;
    return clean(await User.findOne({ id: key }).lean());
  },

  async findUserByEmail(email) {
    if (typeof email !== 'string' || !email.trim()) return undefined;
    return clean(await User.findOne({ email: email.trim().toLowerCase() }).lean());
  },

  async insertUser(user) {
    const created = await User.create(user);
    return plain(created.toObject());
  },

  async updateUser(id, patch) {
    const key = normalizeId(id);
    if (!key) return undefined;
    const { id: _ignoreId, ...safePatch } = patch;
    return clean(
      await User.findOneAndUpdate({ id: key }, { $set: safePatch }, { new: true }).lean(),
    );
  },

  /**
   * Records one wrong password. After 5 in a row the account is locked for 15 minutes.
   * Returns { locked, lockUntil, attemptsLeft }.
   */
  async registerFailedLogin(id, maxAttempts = 5, lockMinutes = 15) {
    const user = await User.findOneAndUpdate(
      { id },
      { $inc: { failedLoginAttempts: 1 } },
      { new: true },
    ).lean();
    if (!user) return { locked: false, lockUntil: null, attemptsLeft: maxAttempts };
    if (user.failedLoginAttempts >= maxAttempts) {
      const lockUntil = new Date(Date.now() + lockMinutes * 60 * 1000);
      await User.updateOne({ id }, { $set: { lockUntil, failedLoginAttempts: 0 } });
      return { locked: true, lockUntil: lockUntil.toISOString(), attemptsLeft: 0 };
    }
    return { locked: false, lockUntil: null, attemptsLeft: maxAttempts - user.failedLoginAttempts };
  },

  /** Called after a successful login: clears the wrong-password counter and any lock. */
  async clearFailedLogins(id) {
    await User.updateOne({ id }, { $set: { failedLoginAttempts: 0, lockUntil: null } });
  },

  async deleteUser(id) {
    const key = normalizeId(id);
    if (!key) return false;
    const result = await User.deleteOne({ id: key });
    return result.deletedCount > 0;
  },

  /**
   * Finds available donors within maxDistanceKm of the hospital who have a matching blood group
   * and whose 90-day cooldown is over. Uses the 2dsphere index ($near) and returns nearest first.
   */
  async queryNearbyDonors(hospitalCoords, allowedBloodGroups, maxDistanceKm, excludeUserId) {
    const filter = {
      isAvailable: true,
      bloodGroup: { $in: allowedBloodGroups },
      nextEligibleDate: { $lte: new Date() },
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: hospitalCoords },
          $maxDistance: maxDistanceKm * 1000,
        },
      },
    };
    const excluded = [excludeUserId].flat().filter(Boolean);
    if (excluded.length) filter.id = { $nin: excluded };

    const candidates = (await User.find(filter).lean()).map(plain);
    return candidates
      .map((user) => ({
        user,
        distanceKm: calculateDistanceKm(hospitalCoords, user.location.coordinates),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  },

  /* ----------------------------- Blood requests ------------------------------ */

  /** Newest first, with cancelled requests pushed to the bottom. */
  async getRequests() {
    const all = (await BloodRequest.find().sort({ createdAt: -1 }).lean()).map(plain);
    return [
      ...all.filter((r) => r.status !== 'CANCELLED'),
      ...all.filter((r) => r.status === 'CANCELLED'),
    ];
  },

  async findRequestById(id) {
    const key = normalizeId(id);
    if (!key) return undefined;
    return clean(await BloodRequest.findOne({ id: key }).lean());
  },

  async insertRequest(request) {
    const created = await BloodRequest.create(request);
    return plain(created.toObject());
  },

  async updateRequest(id, patch) {
    const key = normalizeId(id);
    if (!key) return undefined;
    const { id: _ignoreId, ...safePatch } = patch;
    return clean(
      await BloodRequest.findOneAndUpdate({ id: key }, { $set: safePatch }, { new: true }).lean(),
    );
  },

  /** Adds a report to a request. Returns undefined if the request is missing or already reported by this user. */
  async addReport(requestId, report) {
    const updated = await BloodRequest.findOneAndUpdate(
      { id: requestId, 'reports.reporterId': { $ne: report.reporterId } },
      { $push: { reports: report } },
      { new: true },
    ).lean();
    return clean(updated);
  },

  async dismissReports(requestId) {
    return clean(
      await BloodRequest.findOneAndUpdate(
        { id: requestId },
        { $set: { reports: [] } },
        { new: true },
      ).lean(),
    );
  },

  async getReportedRequests() {
    return (
      await BloodRequest.find({ 'reports.0': { $exists: true } })
        .sort({ createdAt: -1 })
        .lean()
    ).map(plain);
  },

  /* ----------------------------- Ephemeral chats ----------------------------- */

  async getOrCreateChat(requestId) {
    const chat = await EphemeralChat.findOneAndUpdate(
      { requestId },
      { $setOnInsert: { requestId, messages: [], expiresAt: null } },
      { new: true, upsert: true },
    ).lean();
    return plain(chat);
  },

  /** Atomically appends one message (and optionally sets the 24h expiry) to a chat. */
  async appendChatMessage(requestId, message, expiresAt) {
    const update = { $push: { messages: message } };
    if (expiresAt) update.$set = { expiresAt };
    const chat = await EphemeralChat.findOneAndUpdate({ requestId }, update, {
      new: true,
      upsert: true,
    }).lean();
    return plain(chat);
  },

  /** Deletes a chat room (used when a request is reopened so the next donor sees no old messages). */
  async resetChat(requestId) {
    await EphemeralChat.deleteOne({ requestId });
  },

  async setChatExpiry(requestId, expiresAt) {
    await EphemeralChat.updateOne({ requestId }, { $set: { expiresAt } }, { upsert: true });
  },

  /** MongoDB's TTL index already does this; the cron calls it too so expiry is deterministic. */
  async purgeExpiredChats() {
    const result = await EphemeralChat.deleteMany({ expiresAt: { $ne: null, $lte: new Date() } });
    return result.deletedCount;
  },

  /* ------------------------------- Certificates ------------------------------ */

  async getCertificatesByDonor(donorId) {
    return (await Certificate.find({ donorId }).sort({ issuedAt: -1 }).lean()).map(plain);
  },

  async findCertificateByRequest(requestId) {
    return clean(await Certificate.findOne({ requestId }).lean());
  },

  async insertCertificate(cert) {
    const created = await Certificate.create(cert);
    return plain(created.toObject());
  },

  /* --------------------------------- Seeding --------------------------------- */

  /**
   * Wipes the collections and loads the given dataset (used by seed + "reset demo").
   * With keepRealUsers, only the fake @bloodbuddy.demo users are replaced, so real registered
   * accounts (including the admin) survive. Requests, chats and certificates are always cleared.
   */
  async replaceAll(next, { keepRealUsers = false } = {}) {
    await Promise.all([
      User.deleteMany(keepRealUsers ? { email: /@bloodbuddy\.demo$/i } : {}),
      BloodRequest.deleteMany({}),
      EphemeralChat.deleteMany({}),
      Certificate.deleteMany({}),
    ]);
    if (next.users.length) await User.insertMany(next.users);
    if (next.bloodRequests.length) await BloodRequest.insertMany(next.bloodRequests);
    if (next.ephemeralChats.length) await EphemeralChat.insertMany(next.ephemeralChats);
    if (next.certificates.length) await Certificate.insertMany(next.certificates);
  },
};
