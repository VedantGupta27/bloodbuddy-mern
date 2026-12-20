import { v4 as uuidv4 } from 'uuid';
import { dbStore } from '../db/store.js';
import { toPublicRequest } from '../services/matchingService.js';

/**
 * Function: registerSocketHandlers
 * Purpose: Configures authoritative Socket.io room isolation, live donor GPS/ETA updates,
 *          and idempotent masked EphemeralChat message broadcasting.
 */

/**
 * Wraps an async socket handler so a database error is logged instead of crashing the process.
 */
function safe(handler) {
  return async (...args) => {
    try {
      await handler(...args);
    } catch (err) {
      console.error('[socket] handler error:', err.message);
    }
  };
}

export function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    socket.on('join_user_room', (userId) => {
      if (!userId) return;
      socket.join(`user:${userId}`);
    });
    socket.on(
      'join_request_room',
      safe(async ({ requestId, userId }) => {
        if (!requestId) return;
        const request = await dbStore.findRequestById(requestId);
        if (!request) return;
        // A donor who was declined at the hospital cannot see this request at all.
        if (userId && (request.declinedDonors || []).includes(userId)) return;
        const isSeeker = Boolean(userId && userId === request.seekerId);
        const isParticipant = Boolean(isSeeker || (userId && userId === request.matchedDonorId));
        // Only the seeker and the matched donor join the live room (chat, GPS, state updates).
        // Everyone else just receives a one-time public snapshot.
        if (isParticipant) {
          socket.join(`request:${requestId}`);
        }
        socket.emit('request_state_sync', toPublicRequest(request, { includeToken: isSeeker }));
        if (isParticipant) {
          const chat = await dbStore.getOrCreateChat(requestId);
          socket.emit('chat_history_sync', chat);
        }
      }),
    );
    socket.on(
      'donor_location_update',
      safe(async ({ requestId, userId, lat, lng }) => {
        const request = await dbStore.findRequestById(requestId);
        if (!request || request.matchedDonorId !== userId || request.status !== 'DONOR_ACCEPTED') {
          return;
        }
        const nextLocation = {
          type: 'Point',
          coordinates: [lng, lat],
        };
        const updated = await dbStore.updateRequest(requestId, {
          matchedDonorLocation: nextLocation,
          trackingStage:
            request.trackingStage === 'VETTING_CLEARED' ? 'EN_ROUTE' : request.trackingStage,
        });
        if (updated) {
          io.to(`request:${requestId}`).emit('donor_location_synced', {
            requestId,
            matchedDonorLocation: nextLocation,
            trackingStage: updated.trackingStage,
          });
        }
      }),
    );
    socket.on(
      'chat_message',
      safe(async ({ requestId, senderId, text, clientMsgId }) => {
        const cleanText = (text || '').trim();
        if (!requestId || !senderId || !cleanText) return;
        const request = await dbStore.findRequestById(requestId);
        if (!request || request.status === 'CANCELLED') return;
        const isSeeker = request.seekerId === senderId;
        const isDonor = request.matchedDonorId === senderId;
        if (!isSeeker && !isDonor) return;
        const user = await dbStore.findUserById(senderId);
        const chat = await dbStore.getOrCreateChat(requestId);
        const msgId = clientMsgId || `msg-${uuidv4().slice(0, 8)}`;
        // Idempotency guard to prevent duplicate broadcasts on reconnect
        if (chat.messages.some((m) => m.id === msgId)) return;
        const message = {
          id: msgId,
          senderId,
          senderAlias: isSeeker
            ? `Seeker (${user?.maskedName || 'Family'})`
            : `Donor (${user?.maskedName || 'Volunteer'})`,
          senderRole: isSeeker ? 'SEEKER' : 'DONOR',
          text: cleanText.slice(0, 500),
          timestamp: new Date().toISOString(),
        };
        await dbStore.appendChatMessage(requestId, message);
        io.to(`request:${requestId}`).emit('chat_message_received', message);
      }),
    );
  });
}
