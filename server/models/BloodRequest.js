import mongoose from 'mongoose';
import { pointSchema } from './User.js';

/** A "report this request" flag raised by a signed-in user; only the admin can see these. */
const reportSchema = new mongoose.Schema(
  {
    reporterId: { type: String, required: true },
    reason: { type: String, required: true, maxlength: 200 },
    createdAt: { type: Date, default: () => new Date() },
  },
  { _id: false }
);

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/**
 * BloodRequest: one emergency request raised by a seeker.
 * status:        ACTIVE -> DONOR_ACCEPTED -> COMPLETED (or CANCELLED / EXPIRED)
 * trackingStage: BROADCASTED -> VETTING_CLEARED -> EN_ROUTE -> ARRIVED -> QR_VERIFIED
 * (ARRIVED = donor checked in at the hospital; QR_VERIFIED = seeker confirmed the donation happened)
 */
const bloodRequestSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    seekerId: { type: String, required: true, index: true },
    seekerMaskedName: { type: String, required: true },
    patientName: { type: String, required: true },
    requiredBloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
    compatibleGroupsExpanded: { type: Boolean, default: false },
    compatibleGroupsUsed: { type: [String], default: [] },
    unitsNeeded: { type: Number, required: true, min: 1, max: 6 },
    hospitalName: { type: String, required: true },
    hospitalLocation: { type: pointSchema, required: true },
    requisitionSlipUrl: { type: String, default: null },
    ocrExtractedText: { type: String, default: '' },
    ocrMatchedKeywords: { type: [String], default: [] },
    isSlipVerified: { type: Boolean, default: false },
    searchRadiusKm: { type: Number, default: 2 },
    status: {
      type: String,
      enum: ['ACTIVE', 'DONOR_ACCEPTED', 'COMPLETED', 'EXPIRED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    trackingStage: {
      type: String,
      enum: ['BROADCASTED', 'VETTING_CLEARED', 'EN_ROUTE', 'ARRIVED', 'QR_VERIFIED'],
      default: 'BROADCASTED',
    },
    matchedDonorId: { type: String, default: null },
    matchedDonorMaskedName: { type: String, default: null },
    matchedDonorLocation: { type: pointSchema, default: null },
    verificationQrToken: { type: String, default: null },
    notifiedDonors: { type: [String], default: [] },
    // Donors who reached the hospital but could not donate; never matched to this request again
    declinedDonors: { type: [String], default: [] },
    arrivedAt: { type: Date, default: null },
    reports: { type: [reportSchema], default: [] },
    viewingDonorsCount: { type: Number, default: 0 },
    createdAt: { type: Date, default: () => new Date() },
    completedAt: { type: Date, default: null },
  },
  { versionKey: false },
);

export const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);
