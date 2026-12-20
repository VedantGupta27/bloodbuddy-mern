export const ARCHITECTURE_FLOWCHARTS = [
  {
    id: 'system-arch',
    title: '01. End-to-End System Architecture',
    subtitle:
      'Client React SPA, Unified Express + Socket.io Server, Google Maps SDK, Tesseract OCR, and Geo+TTL Store',
    mermaidCode: `flowchart TB
  subgraph Client["React + Vite Frontend"]
    UI_Feed["Live Feed & Google Maps (AdvancedMarker + Circle)"]
    UI_Req["Emergency Request Form + Places Autocomplete"]
    UI_Vet["4-Question Vetting Bot Modal"]
    UI_Match["Live Match Room (Routes API + QR + Ephemeral Chat)"]
    UI_Dash["Donor Dashboard + jsPDF Certificate"]
  end

  subgraph Server["Unified Node.js + Express + Socket.io Server (Port 3000)"]
    API_Auth["JWT Auth + AES-256 Phone Encryption"]
    API_OCR["Multer + Tesseract.js OCR Verifier"]
    Svc_Match["Geo Matcher + Node-Cron Escalator (2km -> 5km -> 10km)"]
    Svc_QR["QR Handshake + 90-Day Cooldown + Honor Engine"]
    WS_Room["Socket.io Rooms (user:<id>, request:<id>)"]
  end

  subgraph Data["Persistence Layer (Local Geo+TTL Store / Optional MongoDB)"]
    Col_Users["Users (GeoJSON Point, Cooldown, Honor)"]
    Col_Reqs["BloodRequests (Status, Radius, QR Token, SMS Log)"]
    Col_Chat["EphemeralChats (24h Post-Completion TTL)"]
  end

  UI_Req -->|Multipart Slip + Coords| API_OCR --> Svc_Match
  UI_Feed <-->|REST + Socket.io Alerts| WS_Room
  UI_Vet -->|POST /respond| Svc_Match
  UI_Match <-->|Chat + GPS + QR Verify| WS_Room & Svc_QR
  API_Auth & Svc_Match & Svc_QR & WS_Room --> Data`,
    asciiDiagram: `+-------------------------------------------------------------------+
|                     React + Vite Browser Client                   |
|  [Live Feed + Google Maps]  [Request Form]  [Vetting Bot Modal]   |
|  [Live Match Room: Route.computeRoutes + QR + Socket.io Chat]     |
+---------------------------------+---------------------------------+
                                  | HTTPS REST (JWT) + WebSocket
                                  v
+-------------------------------------------------------------------+
|         Node.js + Express + Socket.io Unified Server (:3000)      |
|  [Auth & AES Privacy] -> [Multer + Tesseract OCR] -> [Geo Match]  |
|  [Node-Cron Radius Escalator (2->5->10 km)] -> [QR Honor Engine]  |
+---------------------------------+---------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|      Geo + TTL Persistence Layer (2dsphere Haversine + 24h TTL)   |
|         Users   |   BloodRequests   |   EphemeralChats            |
+-------------------------------------------------------------------+`,
  },
  {
    id: 'geo-escalation',
    title: '02. Geospatial Matching & Cron Radius Escalation',
    subtitle: 'Automated 2 km -> 5 km -> 10 km + Compatible Blood Group expansion every 60 seconds',
    mermaidCode: `flowchart TD
  Start(["Emergency Request Created"]) --> OCR["Run Tesseract.js OCR on Slip"]
  OCR --> InitSearch["Query Eligible Donors: Exact Group, <= 2 km, Available, Cooldown Expired"]
  InitSearch --> Emit2["Emit Socket 'new_blood_alert' to Donor Room"]
  Emit2 --> CronWait{"Cron Tick (60s): Request Still ACTIVE?"}
  CronWait -- "No (DONOR_ACCEPTED / COMPLETED)" --> Done(["Stop Escalation"])
  CronWait -- "Yes, >= 5 mins & Radius < 5km" --> Expand5["Expand Radius to 5 km (Exact Group)"]
  Expand5 --> Notify5["Notify Newly Reached Donors (Socket)"]
  Notify5 --> CronWait
  CronWait -- "Yes, >= 10 mins & Radius < 10km" --> Expand10["Expand to 10 km + Activate ABO/Rh Compatible Matrix"]
  Expand10 --> Notify10["Notify Compatible Donors (e.g., O- Universal)"]
  Notify10 --> CronWait`,
    asciiDiagram: `[Request Created] --> [Tesseract OCR] --> [Search <= 2 km, Exact Group]
                                                |
                                                v
                                     [Emit Socket Alert]
                                                |
                        +-----------------------+-----------------------+
                        |                                               |
                 (< 5 min: Wait)                                 (>= 5 min & ACTIVE)
                                                                        |
                                                                        v
                                                         [Expand 5 km, Notify New Donors]
                                                                        |
                                                                 (>= 10 min & ACTIVE)
                                                                        |
                                                                        v
                                                    [Expand 10 km + Compatible ABO/Rh Matrix]`,
  },
  {
    id: 'vetting-bot',
    title: '03. Vetting Bot Medical Screening Flowchart',
    subtitle:
      '4-question mandatory health gate enforcing patient safety and automatic deferral locks',
    mermaidCode: `flowchart TD
  Click(["Donor Clicks 'Respond to Request'"]) --> Q1{"Alcohol in last 24h?"}
  Q1 -- Yes --> Defer2["Block Opt-In · 48h Deferral"]
  Q1 -- No --> Q2{"Fever, cold, or infection?"}
  Q2 -- Yes --> Defer14["Block Opt-In · 14-Day Deferral"]
  Q2 -- No --> Q3{"Recent antibiotics, tattoo, or piercing?"}
  Q3 -- Yes --> Defer90["Block Opt-In · 90-Day Deferral"]
  Q3 -- No --> Q4{"At least 90 days since last donation?"}
  Q4 -- No --> Defer90
  Q4 -- Yes --> CheckDB{"DB nextEligibleDate <= Today?"}
  CheckDB -- No --> BlockCD["Block Opt-In · Existing Cooldown"]
  CheckDB -- Yes --> LockMatch["Assign matchedDonorId · Generate QR Token · Enter Match Room"]`,
    asciiDiagram: `[Donor Clicks Respond]
        |
        v
  Q1: Alcohol < 24h? ---- YES ---> [Block: 2-Day Deferral]
        | NO
        v
  Q2: Fever/Infection? -- YES ---> [Block: 14-Day Deferral]
        | NO
        v
  Q3: Tattoo/Antibiotic? - YES --> [Block: 90-Day Deferral]
        | NO
        v
  Q4: >= 90 Days Gap? --- NO ----> [Block: 90-Day Deferral]
        | YES
        v
  [Clear! Assign Donor + Generate QR Token + Open Match Room]`,
  },
  {
    id: 'qr-handshake',
    title: '04. Hospital QR Handshake & Hero Honor Flow',
    subtitle:
      'Physical proof-of-arrival preventing point farming, locking 90-day cooldown, and generating jsPDF certificates',
    mermaidCode: `flowchart LR
  SeekerQR["Seeker Displays QR (verificationQrToken)"] --> DonorScan["Donor Arrives & Scans via Camera (html5-qrcode) or Manual Token"]
  DonorScan --> ServerCheck{"POST /verify-qr: Token Matches & Donor == matchedDonorId? (marks ARRIVED)"}
  ServerCheck -- Invalid --> Reject["400/403 Error · Keep DONOR_ACCEPTED"]
  ServerCheck -- Valid --> Complete["Mark COMPLETED + Stage QR_VERIFIED"]
  Complete --> Cooldown["Lock Donor nextEligibleDate = +90 Days"]
  Complete --> Honor["Award +100 honorPoints & Update Rank Tier"]
  Complete --> TTL["Set EphemeralChat expiresAt = +24 Hours"]
  Complete --> PDF["Unlock jsPDF Official Lifesaver Certificate"]`,
    asciiDiagram: `[Seeker QR Display] ---> [Donor Scans via Camera / Token] ---> [Server Token Check]
                                                                    |
                      +----------------------+----------------------+
                      |                      |                      |
                      v                      v                      v
               [Mark COMPLETED]      [+90 Day Cooldown]     [+100 Honor + Rank]
                                                                    |
                                             +----------------------+
                                             v                      v
                                  [24h Chat TTL Set]     [jsPDF Certificate]`,
  },
  {
    id: 'privacy-ttl',
    title: '05. Privacy-First Masking & Ephemeral Chat Lifecycle',
    subtitle:
      'Zero public phone exposure via AES-256 encryption, masked handles, and 24-hour TTL purge',
    mermaidCode: `flowchart TD
  Reg["User Registers with Phone"] --> AES["encryptPhone(): AES-256-CBC Ciphertext Stored"]
  AES --> Mask["maskDisplayName(): 'Rahul Sharma' -> 'Rahul S. · Jabalpur'"]
  Mask --> PublicAPI["projectPublicUser(): Strips passwordHash & phoneEncrypted"]
  PublicAPI --> MatchChat["Match Room: Socket.io Room 'request:<id>'"]
  MatchChat --> Msg["Chat Messages Use Masked Alias Only"]
  Msg --> QRDone["QR Handshake Completes Request"]
  QRDone --> SetTTL["Set expiresAt = Completion + 24 Hours"]
  SetTTL --> CronPurge["Cron Sweeper / MongoDB TTL Index Deletes Chat Record"]`,
    asciiDiagram: `[Raw Phone] -> [AES-256-CBC Encrypt] -> [DB Storage (Never Returned in API)]
[Full Name] -> [maskDisplayName()]   -> ["Rahul S. · Jabalpur" in Feeds/Leaderboards]
[Match Chat]-> [Room Isolation]      -> [24h TTL Countdown] -> [Auto-Purged by Cron]`,
  },
];
export const FUNCTION_NOTES = [
  {
    id: 'fn-register',
    name: 'POST /api/auth/register (registerUserWithGeo)',
    layer: 'Backend Auth & Privacy',
    modulePath: 'server/routes/api.ts',
    signature:
      'registerUserWithGeo(req: Request<{ name, email, password, phone, city, bloodGroup, lng, lat }>) -> Promise<{ token, user }>',
    purpose:
      'Creates a new verified user account with hashed credentials, AES-256 encrypted phone number, masked community handle, and GeoJSON Point coordinates.',
    inputs: [
      'name, email, password, phone, city, bloodGroup',
      'lng (longitude), lat (latitude) captured via browser Geolocation API',
    ],
    outputs: ['HTTP 201 JSON { token: JWT, user: PublicUserProfile }'],
    flowchartSteps: [
      '1. Validate mandatory fields and confirm bloodGroup belongs to the 8 ABO/Rh types.',
      '2. Check email uniqueness in dbStore; return 409 Conflict if duplicate.',
      '3. Hash password using bcrypt (10 salt rounds).',
      '4. Encrypt phone number via encryptPhone() and derive maskedName via maskDisplayName().',
      '5. Store GeoJSON Point { type: "Point", coordinates: [lng, lat] } and issue 7-day JWT.',
    ],
    securityOrComplexityNote:
      'O(1) hash + persistence. Strips passwordHash and phoneEncrypted before returning profile.',
  },
  {
    id: 'fn-encrypt-mask',
    name: 'encryptPhone / decryptPhone / maskDisplayName',
    layer: 'Backend Auth & Privacy',
    modulePath: 'server/utils/bloodCompatibility.ts',
    signature:
      'encryptPhone(raw: string): string | maskDisplayName(fullName: string, city: string): string',
    purpose:
      'Protects donor and seeker personally identifiable contact details at rest and in public API projections.',
    inputs: ['rawPhone (string)', 'fullName (string)', 'city (string)'],
    outputs: [
      'AES-256-CBC iv:ciphertext hex string',
      'Masked display string e.g. "Rahul S. · Jabalpur"',
    ],
    flowchartSteps: [
      '1. Generate 16-byte cryptographic random IV per phone record.',
      '2. Derive 256-bit key via SHA-256 of PHONE_ENCRYPTION_KEY environment secret.',
      '3. Cipher raw phone and concatenate ivHex:encryptedPayload.',
      '4. Mask public display name by keeping first name + last initial + city.',
    ],
    securityOrComplexityNote: 'Raw encrypted phones are never projected to public API responses.',
  },
  {
    id: 'fn-blood-compat',
    name: 'getCompatibleDonorGroups & calculateDistanceKm',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/utils/bloodCompatibility.ts',
    signature:
      'getCompatibleDonorGroups(recipient: BloodGroup): BloodGroup[] | calculateDistanceKm(a, b): number',
    purpose:
      'Resolves medically valid ABO/Rh donor blood types during 10 km escalation and computes spherical Haversine distance between GeoJSON coordinates.',
    inputs: ['recipientGroup (e.g., "A+")', 'coordA [lng1, lat1], coordB [lng2, lat2]'],
    outputs: [
      'Ordered BloodGroup[] (exact match prioritized first, e.g. ["A+", "O-", "O+", "A-"])',
      'Distance in kilometers rounded to 2 decimals',
    ],
    flowchartSteps: [
      '1. Look up recipientGroup in RECIPIENT_COMPATIBILITY_MAP.',
      '2. Prepend exact blood type before compatible types.',
      '3. Convert degree deltas to radians and evaluate Haversine great-circle arc across Earth radius (6,371 km).',
    ],
    securityOrComplexityNote:
      'O(1) lookup and spherical math; mirrors MongoDB 2dsphere $near spherical calculations.',
  },
  {
    id: 'fn-ocr',
    name: 'verifyHospitalSlipOcr',
    layer: 'Backend OCR & Persistence',
    modulePath: 'server/services/ocrService.ts',
    signature:
      'verifyHospitalSlipOcr(filePath: string, requiredBloodGroup: BloodGroup) => Promise<OcrVerificationResult>',
    purpose:
      'Verifies authenticity of uploaded hospital requisition slips locally using Tesseract.js OCR without external Vision API calls.',
    inputs: ['filePath (Multer-saved image path)', 'requiredBloodGroup (BloodGroup)'],
    outputs: ['{ ocrExtractedText, matchedKeywords, isSlipVerified, confidence }'],
    flowchartSteps: [
      '1. Multer validates MIME type (image/*) and size (<= 6 MB) into uploads/.',
      '2. Execute Tesseract.recognize(filePath, "eng") with a 15-second timeout guard.',
      '3. Normalize extracted text and scan for clinical keywords ("blood", "hospital", "patient", "requisition", "icu").',
      '4. Scan for blood group tokens (e.g. "O+", "O POSITIVE").',
      '5. Flag isSlipVerified = true if blood token matches OR >= 2 clinical keywords are present.',
    ],
    securityOrComplexityNote:
      '100% local execution; never leaks patient slip imagery to third-party cloud APIs.',
  },
  {
    id: 'fn-broadcast',
    name: 'findNearbyEligibleDonors & broadcastEmergencyRequest',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/services/matchingService.ts',
    signature:
      'broadcastEmergencyRequest(io: SocketIOServer, request: BloodRequestRecord): BloodRequestRecord',
    purpose:
      'Executes initial 2 km geospatial discovery for available, cooldown-cleared donors and emits privacy-masked Socket.io alerts.',
    inputs: ['io (Socket.io server)', 'request (newly persisted BloodRequestRecord)'],
    outputs: ['Updated BloodRequestRecord with notifiedDonors'],
    flowchartSteps: [
      '1. Query donors where isAvailable === true, nextEligibleDate <= now, bloodGroup matches, and Haversine distance <= 2 km.',
      '2. Emit "new_blood_alert" strictly to each matched donor private room ("user:<id>").',
      '3. Broadcast "feed_request_updated" to refresh live map and request cards.',
    ],
    securityOrComplexityNote:
      'O(N) geospatial scan in local store (O(log N) with MongoDB 2dsphere index).',
  },
  {
    id: 'fn-cron-escalate',
    name: 'escalateUnclaimedRequests',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/services/matchingService.ts',
    signature:
      'escalateUnclaimedRequests(io: SocketIOServer, manualRequestId?: string): BloodRequestRecord[]',
    purpose:
      'Scheduled node-cron job (every 60s) expanding unclaimed emergency searches from 2 km -> 5 km (at 5 min) -> 10 km + compatible ABO/Rh groups (at 10 min).',
    inputs: ['io (Socket.io server)', 'optional manualRequestId for instant demo escalation'],
    outputs: ['Array of escalated BloodRequestRecords'],
    flowchartSteps: [
      '1. Filter all requests where status === "ACTIVE".',
      '2. Compute elapsedMinutes = (now - createdAt) / 60000.',
      '3. If >= 5 min and radius < 5 km: set searchRadiusKm = 5.',
      '4. If >= 10 min and radius < 10 km: set searchRadiusKm = 10 AND compatibleGroupsExpanded = true.',
      '5. Query newly covered donors (excluding previously notifiedDonors) and dispatch Socket.io alerts.',
    ],
    securityOrComplexityNote:
      'Deduplicates notifiedDonors so previously alerted donors are not spammed on escalation.',
  },
  {
    id: 'fn-vetting',
    name: 'evaluateDonorVettingBot & acceptBloodRequest',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/services/matchingService.ts',
    signature:
      'acceptBloodRequest(io, requestId, donor, answers: VettingAnswers) => { ok, status, request?, deferral? }',
    purpose:
      'Acts as the automated medical screening gate before donor-seeker matching. Enforces deferrals on unsafe answers and locks match atomically on clearance.',
    inputs: ['requestId', 'donor UserRecord', '4 boolean VettingAnswers'],
    outputs: ['HTTP 200 matched request OR HTTP 422 medical deferral explanation'],
    flowchartSteps: [
      '1. Verify request is ACTIVE and donor !== seeker.',
      '2. Check all 4 questions: alcohol (<24h -> 2d), fever/infection (14d), antibiotics/tattoo (90d), >=90d gap (90d).',
      '3. On any failure: persist nextEligibleDate + deferralReason, set isAvailable = false, and block opt-in.',
      '4. On clearance: assign matchedDonorId, set status = "DONOR_ACCEPTED", trackingStage = "VETTING_CLEARED", generate unique BB-... QR token.',
      '5. Initialize EphemeralChat with masked dispatch notice and emit "request_matched" to both parties.',
    ],
    securityOrComplexityNote:
      'Protects against race conditions by rejecting any request already transitioned out of ACTIVE.',
  },
  {
    id: 'fn-qr-verify',
    name: 'checkInDonorArrival',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/services/matchingService.js',
    signature: 'checkInDonorArrival(io, requestId, donorId, scannedToken) => { ok, request }',
    purpose:
      "Step 1 of the hospital handshake. Validates physical presence at the hospital desk via the seeker's QR token and marks the donor as ARRIVED. It does not award anything, because the donation has not happened yet.",
    inputs: ['requestId', 'donorId', 'scannedToken (from camera QR or manual input)'],
    outputs: ['BloodRequest with trackingStage = "ARRIVED"'],
    flowchartSteps: [
      '1. Confirm caller === matchedDonorId and scannedToken matches verificationQrToken (case-insensitive).',
      '2. Set trackingStage = "ARRIVED" and arrivedAt = now (status stays DONOR_ACCEPTED).',
      '3. Post a system chat message and broadcast "request_state_sync" so the seeker sees the outcome panel.',
    ],
    securityOrComplexityNote:
      'verificationQrToken is redacted from all API responses except the Seeker view. Check-in alone gives no points, certificate or cooldown.',
  },
  {
    id: 'fn-confirm-outcome',
    name: 'confirmDonationOutcome',
    layer: 'Backend Geo & Matching',
    modulePath: 'server/services/matchingService.js',
    signature:
      'confirmDonationOutcome(io, requestId, seekerId, outcome, reason) => { ok, outcome, request, certificate?, donorPoints?, donorRank? }',
    purpose:
      'Step 2. After check-in, the seeker records what happened. A confirmed donation awards Hero Honor, the 90-day cooldown and the certificate. If the donor was unable to donate, nothing is awarded and the request reopens for other donors.',
    inputs: [
      'requestId',
      'seekerId (must own the request)',
      'outcome: "DONATED" | "UNABLE"',
      'reason (optional)',
    ],
    outputs: [
      'DONATED: Completed BloodRequest, certificate, updated honorPoints & rank',
      'UNABLE: reopened ACTIVE BloodRequest',
    ],
    flowchartSteps: [
      '1. Confirm caller === seekerId, status = DONOR_ACCEPTED and trackingStage = ARRIVED.',
      '2. DONATED: status = "COMPLETED", trackingStage = "QR_VERIFIED", donor nextEligibleDate = +90 days, +100 honorPoints, rank recomputed.',
      '3. DONATED: set EphemeralChat expiresAt = now + 24h, insert certificate, emit "donation_completed".',
      '4. UNABLE: add donor to declinedDonors, clear match + QR token, status = "ACTIVE", wipe chat, emit "request_reopened".',
      '5. UNABLE: re-run the geospatial broadcast, excluding the seeker and every declined donor.',
    ],
    securityOrComplexityNote:
      'Only the seeker can confirm, so a donor cannot award themselves points. A donor who could not donate keeps their availability and is not locked out for 90 days.',
  },
  {
    id: 'fn-socket',
    name: 'registerSocketHandlers & pruneExpiredEphemeralChats',
    layer: 'Real-Time Socket.io',
    modulePath: 'server/socket/handlers.ts',
    signature:
      'registerSocketHandlers(io: SocketIOServer): void | pruneExpiredEphemeralChats(): number',
    purpose:
      'Maintains room-isolated real-time synchronization for blood alerts, live donor GPS coordinates, idempotent masked chat, and 24-hour TTL pruning.',
    inputs: [
      'Socket events: join_user_room, join_request_room, donor_location_update, chat_message',
    ],
    outputs: [
      'Targeted room emissions: request_state_sync, donor_location_synced, chat_message_received',
    ],
    flowchartSteps: [
      '1. Isolate personal alerts into room "user:<userId>" and active match telemetry into "request:<requestId>".',
      '2. On join_request_room: immediately sync current request state and EphemeralChat history for authorized participants.',
      '3. On chat_message: validate participant membership, deduplicate via clientMsgId (idempotency), mask senderAlias, persist, and broadcast.',
      '4. Cron invokes dbStore.purgeExpiredChats() every minute to delete chats past expiresAt.',
    ],
    securityOrComplexityNote:
      'Server-authoritative source of truth prevents client spoofing or duplicate messages on reconnect.',
  },
  {
    id: 'fn-gmaps-live',
    name: 'LiveEmergencyMap & HospitalAutocompleteInput',
    layer: 'Google Maps Platform',
    modulePath: 'src/components/LiveEmergencyMap.tsx',
    signature:
      'LiveEmergencyMap({ requests, selectedRequestId, onSelectRequest, currentUser, mapsEnabled })',
    purpose:
      'Renders active hospital emergencies using Google Maps AdvancedMarker + Pin, dynamic broadcast radius Circles (2/5/10 km), and Places API New AutocompleteSuggestion.',
    inputs: ['BloodRequest[]', 'currentUser coordinates', 'mapsEnabled boolean'],
    outputs: ['Interactive Google Map with InfoWindows + automatic SVG Proximity Radar fallback'],
    flowchartSteps: [
      '1. Guard all @vis.gl/react-google-maps hooks inside child components mounted only when mapsEnabled === true.',
      '2. Alias Map as GoogleMap to prevent shadowing JavaScript global Map constructor.',
      '3. Render AdvancedMarker pins color-coded by status (Red=ACTIVE, Amber=ACCEPTED, Green=COMPLETED) with mapId="DEMO_MAP_ID".',
      '4. Draw <Circle radius={searchRadiusKm * 1000} /> around selected active hospital.',
      '5. In HospitalAutocompleteInput, use AutocompleteSessionToken + Place.fetchFields() with seeded hospital fallback.',
    ],
    securityOrComplexityNote:
      'Includes quota exhaustion listeners (gm_authFailure, OverQuotaMapError) and attribution ID gmp_mcp_codeassist_v1_aistudio.',
  },
  {
    id: 'fn-gmaps-route',
    name: 'RouteTrackerMap (Route.computeRoutes)',
    layer: 'Google Maps Platform',
    modulePath: 'src/components/RouteTrackerMap.tsx',
    signature:
      'RouteTrackerMap({ hospitalName, hospitalLocation, donorLocation, donorMaskedName, mapsEnabled })',
    purpose:
      'Computes and draws the real-time driving route and ETA between the matched donor and target hospital using modern Google Maps Routes API.',
    inputs: ['donorLocation GeoPoint', 'hospitalLocation GeoPoint'],
    outputs: [
      'Rendered route polyline, auto-fitted LatLngBounds viewport, and km / mins ETA summary',
    ],
    flowchartSteps: [
      '1. Load modern routes library via useMapsLibrary("routes").',
      '2. Call Route.computeRoutes({ origin, destination, travelMode: "DRIVING", fields: ["path","distanceMeters","durationMillis","viewport"] }).',
      '3. Render polylines via primaryRoute.createPolylines() and clean up previous polylines on coordinate update.',
      '4. Fit map viewport to primaryRoute.viewport and display live distance/ETA.',
      '5. Fall back cleanly to Haversine telemetry view if offline or quota-limited.',
    ],
    securityOrComplexityNote:
      'Avoids deprecated DirectionsService and CORS-blocked client REST calls by using the official Maps JS SDK Routes wrapper.',
  },
  {
    id: 'fn-match-room-pdf',
    name: 'LiveMatchRoom & generateLifesaverCertificatePdf',
    layer: 'Frontend Core Workflows',
    modulePath: 'src/components/LiveMatchRoom.tsx & src/utils/certificatePdf.ts',
    signature:
      'LiveMatchRoom({ requestId, mapsEnabled, onBackToFeed }) | generateLifesaverCertificatePdf(cert)',
    purpose:
      'Orchestrates the 4-stage live progress tracker, Seeker QR generation (qrcode), Donor camera/manual QR scanning (html5-qrcode), real-time masked chat, and jsPDF certificate export.',
    inputs: ['requestId', 'Socket.io live events', 'QR token string'],
    outputs: ['Synchronized UI state + downloadable A4 landscape Lifesaver Certificate PDF'],
    flowchartSteps: [
      '1. Hydrate request + chat via GET /api/requests/:id and join Socket room request:<id>.',
      '2. Seeker renders scannable QR image from verificationQrToken using QRCode.toDataURL().',
      '3. Donor clicks "Start En Route" (updating GPS progress) and "Arrived at Hospital — Scan QR" (Html5Qrcode camera or manual token).',
      '4. On QR verification success, display completion banner and invoke generateLifesaverCertificatePdf(cert) using jsPDF.',
    ],
    securityOrComplexityNote:
      'Camera scanner safely stops video tracks on unmount or verification completion.',
  },
];
/**
 * Function: buildFullMarkdownReport
 * Purpose: Compiles all flowcharts and per-function documentation into a single
 *          clean Markdown document ready for academic reports.
 */
export function buildFullMarkdownReport() {
  const lines = [
    '# Blood Buddy — Technical Architecture, Flowcharts & Function Notes',
    '',
    'Generated for academic project reporting and architecture diagramming.',
    '',
    '---',
    '',
    '## Part 1: System Architecture & Process Flowcharts',
    '',
  ];
  for (const fc of ARCHITECTURE_FLOWCHARTS) {
    lines.push(`### ${fc.title}`);
    lines.push(`*${fc.subtitle}*`);
    lines.push('');
    lines.push('#### Mermaid Flowchart');
    lines.push('```mermaid');
    lines.push(fc.mermaidCode);
    lines.push('```');
    lines.push('');
    lines.push('#### ASCII Architecture Diagram');
    lines.push('```text');
    lines.push(fc.asciiDiagram);
    lines.push('```');
    lines.push('');
  }
  lines.push('---');
  lines.push('');
  lines.push('## Part 2: Per-Function Engineering Reference');
  lines.push('');
  for (const fn of FUNCTION_NOTES) {
    lines.push(`### \`${fn.name}\``);
    lines.push(`- **Layer:** ${fn.layer}`);
    lines.push(`- **Module:** \`${fn.modulePath}\``);
    lines.push(`- **Signature:** \`${fn.signature}\``);
    lines.push(`- **Purpose:** ${fn.purpose}`);
    lines.push(`- **Inputs:** ${fn.inputs.join('; ')}`);
    lines.push(`- **Outputs:** ${fn.outputs.join('; ')}`);
    lines.push('- **Step-by-Step Control Flow:**');
    for (const step of fn.flowchartSteps) {
      lines.push(`  - ${step}`);
    }
    lines.push(`- **Security & Complexity Note:** ${fn.securityOrComplexityNote}`);
    lines.push('');
  }
  return lines.join('\n');
}
