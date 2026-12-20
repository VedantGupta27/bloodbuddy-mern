import mongoose from 'mongoose';

/** Certificate: proof of a verified donation, rendered as a PDF on the client. */
const certificateSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, unique: true },
    requestId: { type: String, required: true, index: true },
    donorId: { type: String, required: true, index: true },
    donorName: { type: String, required: true },
    donorMaskedName: { type: String, required: true },
    bloodGroup: { type: String, required: true },
    hospitalName: { type: String, required: true },
    patientName: { type: String, required: true },
    issuedAt: { type: Date, default: () => new Date() },
    pointsAwarded: { type: Number, default: 100 },
  },
  { versionKey: false },
);

export const Certificate = mongoose.model('Certificate', certificateSchema);
