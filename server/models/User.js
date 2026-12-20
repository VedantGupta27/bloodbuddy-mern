import mongoose from 'mongoose';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const RANKS = ['Rookie', 'Lifesaver', 'Guardian', 'Legend'];

/** GeoJSON Point sub-schema. Coordinate order is [longitude, latitude]. */
export const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false },
);

/**
 * User: donors and seekers share one collection.
 * `id` is our own readable string id (e.g. "user-ab12cd34") used by the API and sockets,
 * so the frontend never has to deal with Mongo ObjectIds.
 */
const userSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    maskedName: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phoneEncrypted: { type: String, required: true }, // AES-256-CBC, never sent to clients
    city: { type: String, default: 'Jabalpur' },
    bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    location: { type: pointSchema, required: true },
    isAvailable: { type: Boolean, default: true },
    lastDonationDate: { type: Date, default: null },
    nextEligibleDate: { type: Date, default: () => new Date() },
    honorPoints: { type: Number, default: 0 },
    rank: { type: String, enum: RANKS, default: 'Rookie' },
    donationCount: { type: Number, default: 0 },
    deferralReason: { type: String, default: null },
    // Brute-force protection: 5 wrong passwords lock sign-in for 15 minutes
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  { versionKey: false },
);

// Powers the $near donor search around a hospital.
userSchema.index({ location: '2dsphere' });

export const User = mongoose.model('User', userSchema);
