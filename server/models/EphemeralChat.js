import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    senderId: { type: String, required: true },
    senderAlias: { type: String, required: true },
    senderRole: { type: String, enum: ['SEEKER', 'DONOR', 'SYSTEM'], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

/**
 * EphemeralChat: one masked chat room per request.
 * `expiresAt` is set to completion time + 24h. The TTL index below makes MongoDB
 * delete the whole document automatically once that moment passes (expireAfterSeconds: 0).
 * Documents where expiresAt is null are never deleted.
 */
const ephemeralChatSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true },
    messages: { type: [messageSchema], default: [] },
    expiresAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false },
);

export const EphemeralChat = mongoose.model('EphemeralChat', ephemeralChatSchema);
