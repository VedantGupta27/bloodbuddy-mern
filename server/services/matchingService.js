import { v4 as uuidv4 } from 'uuid';
import { dbStore } from '../db/store.js';
import {
  calculateDistanceKm,
  calculateHonorRank,
  canDonateTo,
  getCompatibleDonorGroups,
} from '../utils/bloodCompatibility.js';

/**
 * Function: toPublicRequest
 * Purpose: The version of a request that is safe to send over a socket or API.
 *          Always removes internal fields (declinedDonors, reports).
 *          The QR token is only kept when includeToken is true (i.e. for the seeker).
 */
export function toPublicRequest(request, { includeToken = false } = {}) {
  const { declinedDonors: _declined, reports: _reports, ...rest } = request;
  return includeToken ? rest : { ...rest, verificationQrToken: null };
}

/**
 * Function: emitRequestSync
 * Purpose: Sends 'request_state_sync' for one request. The seeker (via their private user room)
 *          gets the QR token; everyone else in the request room gets it without the token.
 */
export function emitRequestSync(io, request) {
  io.to(`request:${request.id}`)
    .except(`user:${request.seekerId}`)
    .emit('request_state_sync', toPublicRequest(request));
  io.to(`user:${request.seekerId}`).emit(
    'request_state_sync',
    toPublicRequest(request, { includeToken: true }),
  );
}

/**
 * Sends a request update to every connected browser EXCEPT donors who were declined on it at the
 * hospital (so the request never reappears in their feed). Never includes the QR token or
 * internal fields.
 */
function broadcastFeedUpdate(io, request) {
  const hiddenFrom = (request.declinedDonors || []).map((id) => `user:${id}`);
  const target = hiddenFrom.length > 0 ? io.except(hiddenFrom) : io;
  target.emit('feed_request_updated', toPublicRequest(request));
}

/**
 * Function: findNearbyEligibleDonors
 * Purpose: Queries donors near the hospital within radiusKm who are available,
 *          have passed their 90-day medical cooldown, and match exact or compatible blood types.
 */
export async function findNearbyEligibleDonors(
  hospitalCoords,
  requiredBloodGroup,
  radiusKm,
  allowCompatible,
  excludeUserId,
) {
  const allowedGroups = allowCompatible
    ? getCompatibleDonorGroups(requiredBloodGroup)
    : [requiredBloodGroup];
  return dbStore.queryNearbyDonors(hospitalCoords, allowedGroups, radiusKm, excludeUserId);
}

/**
 * Function: broadcastEmergencyRequest
 * Purpose: Runs initial 2 km exact-blood-group geospatial search and pushes
 *          real-time 'new_blood_alert' Socket.io events to matching nearby donors.
 */
export async function broadcastEmergencyRequest(io, request) {
  const matched = await findNearbyEligibleDonors(
    request.hospitalLocation.coordinates,
    request.requiredBloodGroup,
    request.searchRadiusKm,
    request.compatibleGroupsExpanded,
    [request.seekerId, ...(request.declinedDonors || [])],
  );
  const newlyNotified = matched.filter((entry) => !request.notifiedDonors.includes(entry.user.id));
  const updated =
    (await dbStore.updateRequest(request.id, {
      notifiedDonors: Array.from(
        new Set([...request.notifiedDonors, ...newlyNotified.map((m) => m.user.id)]),
      ),
      viewingDonorsCount: Math.max(request.viewingDonorsCount, Math.min(newlyNotified.length, 2)),
    })) || request;
  // Emit real-time alert to each eligible donor's private user room without exposing seeker phone
  for (const { user, distanceKm } of newlyNotified) {
    io.to(`user:${user.id}`).emit('new_blood_alert', {
      request: toPublicRequest(updated),
      distanceKm,
      alertReason: `Exact ${request.requiredBloodGroup} match within ${request.searchRadiusKm} km`,
    });
  }
  broadcastFeedUpdate(io, updated);
  return updated;
}

/**
 * Function: escalateUnclaimedRequests
 * Purpose: Cron-scheduled escalation engine (and manual demo trigger).
 *          - After 5 mins (or tier 1): expands search radius from 2 km to 5 km.
 *          - After 10 mins (or tier 2): expands to 10 km AND activates compatible blood groups (e.g., O-).
 */
export async function escalateUnclaimedRequests(io, manualRequestId) {
  const now = Date.now();
  const activeRequests = (await dbStore.getRequests()).filter(
    (r) => r.status === 'ACTIVE' && (!manualRequestId || r.id === manualRequestId),
  );
  const escalated = [];
  for (const req of activeRequests) {
    const elapsedMinutes = (now - new Date(req.createdAt).getTime()) / 60000;
    let nextRadius = req.searchRadiusKm;
    let nextCompatible = req.compatibleGroupsExpanded;
    if (manualRequestId) {
      if (req.searchRadiusKm < 5) {
        nextRadius = 5;
      } else if (req.searchRadiusKm < 10 || !req.compatibleGroupsExpanded) {
        nextRadius = 10;
        nextCompatible = true;
      }
    } else {
      if (elapsedMinutes >= 10 && (req.searchRadiusKm < 10 || !req.compatibleGroupsExpanded)) {
        nextRadius = 10;
        nextCompatible = true;
      } else if (elapsedMinutes >= 5 && req.searchRadiusKm < 5) {
        nextRadius = 5;
      }
    }
    if (nextRadius === req.searchRadiusKm && nextCompatible === req.compatibleGroupsExpanded) {
      continue;
    }
    const compatibleGroupsUsed = nextCompatible
      ? getCompatibleDonorGroups(req.requiredBloodGroup)
      : [req.requiredBloodGroup];
    const newlyFound = (
      await findNearbyEligibleDonors(
        req.hospitalLocation.coordinates,
        req.requiredBloodGroup,
        nextRadius,
        nextCompatible,
        [req.seekerId, ...(req.declinedDonors || [])],
      )
    ).filter((entry) => !req.notifiedDonors.includes(entry.user.id));
    const updated = await dbStore.updateRequest(req.id, {
      searchRadiusKm: nextRadius,
      compatibleGroupsExpanded: nextCompatible,
      compatibleGroupsUsed,
      notifiedDonors: Array.from(
        new Set([...req.notifiedDonors, ...newlyFound.map((m) => m.user.id)]),
      ),
    });
    if (updated) {
      escalated.push(updated);
      for (const { user, distanceKm } of newlyFound) {
        io.to(`user:${user.id}`).emit('new_blood_alert', {
          request: toPublicRequest(updated),
          distanceKm,
          alertReason: nextCompatible
            ? `Escalated ${nextRadius} km + Compatible Blood Group (${user.bloodGroup})`
            : `Escalated ${nextRadius} km radius search`,
        });
      }
      broadcastFeedUpdate(io, updated);
      emitRequestSync(io, updated);
    }
  }
  return escalated;
}

/**
 * Function: evaluateDonorVettingBot
 * Purpose: Evaluates the 4 mandatory medical safety questions before allowing donor opt-in.
 *          If any check fails, calculates a deferral window and locks donor eligibility.
 */
export async function evaluateDonorVettingBot(donor, answers) {
  const now = new Date();
  let deferralDays = 0;
  const reasons = [];
  if (answers.consumedAlcohol24h) {
    deferralDays = Math.max(deferralDays, 2);
    reasons.push('Alcohol consumed within the last 24 hours (48-hour safety buffer required).');
  }
  if (answers.hasFeverOrInfection) {
    deferralDays = Math.max(deferralDays, 14);
    reasons.push('Active fever, cold, or infection requires a 14-day recovery deferral.');
  }
  if (answers.recentAntibioticsOrTattoo) {
    deferralDays = Math.max(deferralDays, 90);
    reasons.push('Recent antibiotics, tattoo, or piercing requires a 90-day medical deferral.');
  }
  if (!answers.atLeast90DaysSinceLastDonation) {
    deferralDays = Math.max(deferralDays, 90);
    reasons.push(
      'Mandatory 90-day recovery interval since your previous blood donation has not elapsed.',
    );
  }
  if (deferralDays > 0) {
    const nextEligible = new Date(now.getTime() + deferralDays * 24 * 60 * 60 * 1000);
    const reasonText = reasons.join(' ');
    await dbStore.updateUser(donor.id, {
      nextEligibleDate: nextEligible.toISOString(),
      deferralReason: reasonText,
      isAvailable: false,
    });
    return {
      cleared: false,
      deferralDays,
      nextEligibleDate: nextEligible.toISOString(),
      reason: reasonText,
    };
  }
  // Also verify existing database 90-day cooldown
  if (new Date(donor.nextEligibleDate).getTime() > now.getTime()) {
    return {
      cleared: false,
      deferralDays: Math.ceil(
        (new Date(donor.nextEligibleDate).getTime() - now.getTime()) / (24 * 60 * 60 * 1000),
      ),
      nextEligibleDate: donor.nextEligibleDate,
      reason:
        donor.deferralReason ||
        'Your account is currently within a mandatory medical cooldown period.',
    };
  }
  return {
    cleared: true,
    deferralDays: 0,
    nextEligibleDate: now.toISOString(),
    reason: null,
  };
}

/**
 * Function: acceptBloodRequest
 * Purpose: Runs Vetting Bot screening, atomically assigns matchedDonorId, generates unique
 *          verificationQrToken, initializes EphemeralChat, and transitions to Live Match Room.
 */
export async function acceptBloodRequest(io, requestId, donor, answers) {
  const request = await dbStore.findRequestById(requestId);
  if (!request) {
    return { ok: false, status: 404, error: 'Emergency blood request not found.' };
  }
  if (request.status !== 'ACTIVE') {
    return {
      ok: false,
      status: 409,
      error: `Request is already ${request.status.replace('_', ' ').toLowerCase()}.`,
    };
  }
  if ((request.declinedDonors || []).includes(donor.id)) {
    return {
      ok: false,
      status: 403,
      error:
        'You were unable to donate for this request earlier, so you cannot respond to it again.',
    };
  }
  if (request.seekerId === donor.id) {
    return {
      ok: false,
      status: 400,
      error: 'You cannot respond as a donor to your own emergency request.',
    };
  }
  if (!canDonateTo(donor.bloodGroup, request.requiredBloodGroup)) {
    const compatibleGroups = getCompatibleDonorGroups(request.requiredBloodGroup);
    return {
      ok: false,
      status: 400,
      error: `Blood group ${donor.bloodGroup} cannot donate to ${request.requiredBloodGroup}. Compatible donor blood groups for ${request.requiredBloodGroup}: ${compatibleGroups.join(', ')}.`,
    };
  }
  const vetting = await evaluateDonorVettingBot(donor, answers);
  if (!vetting.cleared) {
    return {
      ok: false,
      status: 422,
      error: vetting.reason || 'Donor failed Vetting Bot medical screening.',
      deferral: vetting,
    };
  }
  const qrToken = `BB-${uuidv4().split('-')[0].toUpperCase()}-${uuidv4().split('-')[1].toUpperCase()}`;
  const updated = await dbStore.updateRequest(request.id, {
    status: 'DONOR_ACCEPTED',
    trackingStage: 'VETTING_CLEARED',
    matchedDonorId: donor.id,
    matchedDonorMaskedName: donor.maskedName,
    matchedDonorLocation: donor.location,
    verificationQrToken: qrToken,
  });
  if (!updated) {
    return { ok: false, status: 500, error: 'Failed to lock donor match.' };
  }
  const distKm = calculateDistanceKm(
    request.hospitalLocation.coordinates,
    donor.location.coordinates,
  );
  // Seed initial masked system message inside EphemeralChat
  const sysMessage = {
    id: `msg-${uuidv4().slice(0, 8)}`,
    senderId: 'system',
    senderAlias: 'Blood Buddy Dispatch',
    senderRole: 'SYSTEM',
    text: `${donor.maskedName} cleared the 4-point Vetting Bot (${distKm} km away). Personal phone numbers remain masked. Coordinate hospital desk arrival here.`,
    timestamp: new Date().toISOString(),
  };
  await dbStore.appendChatMessage(request.id, sysMessage);
  io.to(`user:${request.seekerId}`).emit(
    'request_matched',
    toPublicRequest(updated, { includeToken: true }),
  );
  io.to(`user:${donor.id}`).emit('request_matched', toPublicRequest(updated));
  emitRequestSync(io, updated);
  io.to(`request:${request.id}`).emit('chat_message_received', sysMessage);
  broadcastFeedUpdate(io, updated);
  return { ok: true, status: 200, request: updated };
}

/**
 * Function: checkInDonorArrival
 * Purpose: Step 1 of the hospital handshake. The matched donor scans (or types) the seeker's QR
 *          token at the hospital. This ONLY records that the donor has arrived.
 *          No points, certificate or cooldown yet: the donation has not happened.
 */
export async function checkInDonorArrival(io, requestId, donorId, scannedToken) {
  const request = await dbStore.findRequestById(requestId);
  if (!request) {
    return { ok: false, status: 404, error: 'Blood request not found.' };
  }
  if (request.status === 'COMPLETED') {
    const existingCert = await dbStore.findCertificateByRequest(request.id);
    return { ok: true, status: 200, request, certificate: existingCert };
  }
  if (request.status !== 'DONOR_ACCEPTED') {
    return { ok: false, status: 400, error: 'Request is not awaiting hospital QR check-in.' };
  }
  if (request.matchedDonorId !== donorId) {
    return { ok: false, status: 403, error: 'Only the matched donor can verify this hospital QR.' };
  }
  if (
    !request.verificationQrToken ||
    scannedToken.trim().toUpperCase() !== request.verificationQrToken.toUpperCase()
  ) {
    return { ok: false, status: 400, error: 'Invalid Hospital QR verification token.' };
  }
  if (request.trackingStage === 'ARRIVED') {
    return { ok: true, status: 200, request };
  }

  const now = new Date();
  const updated = await dbStore.updateRequest(request.id, {
    trackingStage: 'ARRIVED',
    arrivedAt: now.toISOString(),
  });

  const arrivalMsg = {
    id: `msg-${uuidv4().slice(0, 8)}`,
    senderId: 'system',
    senderAlias: 'Hospital QR Gatekeeper',
    senderRole: 'SYSTEM',
    text: `${request.matchedDonorMaskedName} checked in at ${request.hospitalName}. The seeker will confirm the result after the hospital's screening: donation completed, or donor unable to donate.`,
    timestamp: now.toISOString(),
  };
  await dbStore.appendChatMessage(request.id, arrivalMsg);

  emitRequestSync(io, updated);
  io.to(`request:${request.id}`).emit('chat_message_received', arrivalMsg);
  broadcastFeedUpdate(io, updated);

  return { ok: true, status: 200, request: updated };
}

/**
 * Function: confirmDonationOutcome
 * Purpose: Step 2. After the donor has checked in, the SEEKER records what happened.
 *          outcome "DONATED": sets the 90-day cooldown, awards +100 Honor Points, promotes rank,
 *                             schedules the 24h chat TTL and issues the Lifesaver Certificate.
 *          outcome "UNABLE":  no points, no certificate, no cooldown. The donor stays available,
 *                             is excluded from this request, and the request reopens so other
 *                             donors are alerted.
 */
export async function confirmDonationOutcome(io, requestId, seekerId, outcome, reason) {
  const request = await dbStore.findRequestById(requestId);
  if (!request) {
    return { ok: false, status: 404, error: 'Blood request not found.' };
  }
  if (request.seekerId !== seekerId) {
    return { ok: false, status: 403, error: 'Only the seeker can confirm the donation outcome.' };
  }
  if (request.status === 'COMPLETED') {
    const existingCert = await dbStore.findCertificateByRequest(request.id);
    return { ok: true, status: 200, outcome: 'DONATED', request, certificate: existingCert };
  }
  if (request.status !== 'DONOR_ACCEPTED' || request.trackingStage !== 'ARRIVED') {
    return {
      ok: false,
      status: 409,
      error: 'The donor has not checked in at the hospital yet.',
    };
  }
  if (outcome !== 'DONATED' && outcome !== 'UNABLE') {
    return { ok: false, status: 400, error: 'Outcome must be DONATED or UNABLE.' };
  }

  const donor = await dbStore.findUserById(request.matchedDonorId);
  if (!donor) {
    return { ok: false, status: 404, error: 'Donor record not found.' };
  }
  const now = new Date();

  if (outcome === 'UNABLE') {
    const cleanReason =
      typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 200) : 'No reason given';
    const declinedDonors = Array.from(new Set([...(request.declinedDonors || []), donor.id]));

    const reopened = await dbStore.updateRequest(request.id, {
      status: 'ACTIVE',
      trackingStage: 'BROADCASTED',
      matchedDonorId: null,
      matchedDonorMaskedName: null,
      matchedDonorLocation: null,
      verificationQrToken: null,
      arrivedAt: null,
      declinedDonors,
      notifiedDonors: [],
    });

    // Tell both people, then wipe the chat so the next donor never sees it.
    io.to(`request:${request.id}`).emit('request_reopened', {
      request: toPublicRequest(reopened),
      reason: cleanReason,
      previousDonorId: donor.id,
    });
    io.to(`user:${donor.id}`).emit('request_reopened', {
      request: toPublicRequest(reopened),
      reason: cleanReason,
      previousDonorId: donor.id,
    });
    await dbStore.resetChat(request.id);

    // Alert other eligible donors again (the failed donor is excluded).
    const rebroadcasted = await broadcastEmergencyRequest(io, reopened);
    return { ok: true, status: 200, outcome: 'UNABLE', request: rebroadcasted };
  }

  const nextEligible = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const nextPoints = donor.honorPoints + 100;
  const nextRank = calculateHonorRank(nextPoints);
  const nextCount = donor.donationCount + 1;

  await dbStore.updateUser(donor.id, {
    lastDonationDate: now.toISOString(),
    nextEligibleDate: nextEligible.toISOString(),
    honorPoints: nextPoints,
    rank: nextRank,
    donationCount: nextCount,
    isAvailable: false,
    deferralReason: 'Mandatory 90-day post-donation recovery interval.',
  });

  const updatedRequest = await dbStore.updateRequest(request.id, {
    status: 'COMPLETED',
    trackingStage: 'QR_VERIFIED',
    completedAt: now.toISOString(),
  });

  // Schedule EphemeralChat auto-deletion 24 hours after completion
  const chatExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const completionMsg = {
    id: `msg-${uuidv4().slice(0, 8)}`,
    senderId: 'system',
    senderAlias: 'Blood Buddy Dispatch',
    senderRole: 'SYSTEM',
    text: `Donation confirmed by the seeker. +100 Honor Points awarded to ${donor.maskedName}. This temporary chat room will self-destruct in 24 hours.`,
    timestamp: now.toISOString(),
  };
  await dbStore.appendChatMessage(request.id, completionMsg, chatExpiresAt);

  const certificate = {
    certificateId: `BB-CERT-${uuidv4().slice(0, 8).toUpperCase()}`,
    requestId: request.id,
    donorId: donor.id,
    donorName: donor.name,
    donorMaskedName: donor.maskedName,
    bloodGroup: donor.bloodGroup,
    hospitalName: request.hospitalName,
    patientName: request.patientName,
    issuedAt: now.toISOString(),
    pointsAwarded: 100,
  };
  await dbStore.insertCertificate(certificate);

  emitRequestSync(io, updatedRequest);
  io.to(`request:${request.id}`).emit('chat_message_received', completionMsg);
  io.to(`request:${request.id}`).emit('donation_completed', {
    request: toPublicRequest(updatedRequest),
    certificate,
    chatExpiresAt,
    donorPoints: nextPoints,
    donorRank: nextRank,
  });
  broadcastFeedUpdate(io, updatedRequest);

  return {
    ok: true,
    status: 200,
    outcome: 'DONATED',
    request: updatedRequest,
    certificate,
    donorPoints: nextPoints,
    donorRank: nextRank,
  };
}

/**
 * Function: cancelBloodRequest
 * Purpose: Allows the authenticated seeker who created a blood request to cancel it,
 *          invalidates any pending Hospital QR token, records a system chat notice,
 *          and broadcasts the cancellation over Socket.io.
 */
export async function cancelBloodRequest(io, requestId, userId) {
  const request = await dbStore.findRequestById(requestId);
  if (!request) {
    return { ok: false, status: 404, error: 'Emergency blood request not found.' };
  }
  if (request.seekerId !== userId) {
    return {
      ok: false,
      status: 403,
      error: 'Only the seeker who created this request can cancel it.',
    };
  }
  if (request.status === 'COMPLETED') {
    return {
      ok: false,
      status: 409,
      error: 'Completed donations cannot be cancelled.',
    };
  }
  if (request.status === 'CANCELLED') {
    return { ok: true, status: 200, request };
  }
  const now = new Date();
  const updated = await dbStore.updateRequest(request.id, {
    status: 'CANCELLED',
    verificationQrToken: null,
  });
  if (!updated) {
    return { ok: false, status: 500, error: 'Failed to cancel blood request.' };
  }
  if (request.matchedDonorId) {
    const cancelMsg = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      senderId: 'system',
      senderAlias: 'Blood Buddy Dispatch',
      senderRole: 'SYSTEM',
      text: 'This emergency blood request was cancelled by the seeker.',
      timestamp: now.toISOString(),
    };
    const existingChat = await dbStore.getOrCreateChat(request.id);
    await dbStore.appendChatMessage(
      request.id,
      cancelMsg,
      existingChat.expiresAt || new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    );
    io.to(`request:${request.id}`).emit('chat_message_received', cancelMsg);
    io.to(`user:${request.matchedDonorId}`).emit('request_cancelled', toPublicRequest(updated));
  }
  emitRequestSync(io, updated);
  broadcastFeedUpdate(io, updated);
  return { ok: true, status: 200, request: updated };
}
