# COLLEGE PROJECT REPORT

## Blood Buddy: A Privacy-First, Real-Time Peer-to-Peer Emergency Blood Donor Matching Platform

---

## Abstract

During life-threatening medical emergencies, families frequently lose the critical "Golden Hour" searching through outdated blood bank directories or broadcasting personal phone numbers on public social media platforms. **Blood Buddy** is a privacy-first, real-time peer-to-peer (P2P) emergency blood donor matching web application designed to eliminate these delays while safeguarding donor privacy and medical safety.

Built on a unified **Node.js, Express, TypeScript, Socket.io, and React (Vite + Tailwind CSS)** architecture, Blood Buddy replaces passive directories with an active geospatial dispatch pipeline. When a seeker submits an emergency request along with a hospital requisition slip, a local **Tesseract.js Optical Character Recognition (OCR)** engine verifies clinical and blood-group keywords without transmitting sensitive patient imagery to third-party cloud APIs. Eligible, nearby voluntary donors are discovered using **Haversine / GeoJSON `2dsphere` proximity queries** and notified simultaneously via **WebSockets (`Socket.io`)** and a **low-bandwidth SMS alert fallback**. Unclaimed requests automatically escalate every 60 seconds via **`node-cron`**—expanding from an initial **2 km exact-match radius** to **5 km** at 5 minutes and **10 km with ABO/Rh blood compatibility expansion** at 10 minutes.

To prevent unsafe donations and protect personal contact details, donors must clear a mandatory 4-question **Medical Vetting Bot** before entering a privacy-masked **Live Match Room** featuring **Google Maps Platform live route tracking (`Route.computeRoutes`)**, **ephemeral masked chat** (auto-deleted via a 24-hour TTL sweeper), and a physical **Hospital QR Check-In Handshake**. Only after scanning the seeker's hospital QR code does the system mark the donation complete, enforce a **90-day medical recovery cooldown**, award **+100 Hero Honor Points**, update community rank tiers, and generate a verifiable **PDF Lifesaver Certificate (`jsPDF`)**.

---

## Table of Contents

1. Introduction
2. Problem Statement & Motivation
3. Objectives & Scope
4. Existing System vs. Proposed System
5. System Requirements & Technology Stack
6. System Architecture & Data Flow Diagrams (Mermaid + ASCII)
7. Database Design & Schema Architecture
8. Core Algorithms & Module Implementation
9. Detailed Per-Function Engineering Reference
10. Privacy, Security & Medical Safety Controls
11. User Interface & Module Walkthrough
12. Testing, Seeding & Verification
13. Challenges, Limitations & Future Enhancements
14. Conclusion

---

## 1. Introduction

Blood transfusion is an irreplaceable component of emergency trauma care, major surgeries, obstetric emergencies, and chronic hematological treatments. While voluntary blood donation is widely supported in communities, the coordination mechanism between a patient's family at a hospital and a medically eligible nearby donor remains fragmented.

Traditional blood banks maintain static inventories that often face shortages of rare Rh-negative groups (`O-`, `A-`, `B-`, `AB-`), while informal social media appeals expose personal phone numbers permanently, attract unverified or ineligible respondents, and lack live arrival visibility.

**Blood Buddy** addresses this gap by acting as an automated, privacy-preserving emergency connector:
- **Fastest Connector:** Real-time proximity matching with automated radius escalation.
- **Privacy-First:** AES-256-CBC phone encryption at rest, masked identities (`Rahul S. · Jabalpur`), and temporary room-isolated chat.
- **Medical Gatekeeping:** Automated Vetting Bot screening + 90-day post-donation lock, paired with hospital staff acting as the final medical authority via in-person QR check-in.

---

## 2. Problem Statement & Motivation

### 2.1 Problem Statement
In emergency medical situations, patient families suffer from three critical bottlenecks:
1. **Delayed Discovery:** Calling multiple blood banks or posting on WhatsApp/X wastes vital minutes during the Golden Hour.
2. **Privacy Erosion & Harassment:** Publicly sharing phone numbers on social media leaves families and donors exposed to spam or misuse long after the emergency ends.
3. **Unverified Requests & Point Farming:** Without medical slip verification or proof of arrival at the hospital, platforms risk fake emergency alerts, medically ineligible donors, and point-system abuse.

### 2.2 Motivation
The project was motivated by the need to build a **low-dependency, high-reliability emergency web platform** capable of operating even in resource-constrained environments—using local OCR (`Tesseract.js`), a self-contained geospatial + TTL data repository (with optional MongoDB Atlas integration), low-bandwidth SMS alert logs, and modern Google Maps live routing.

---

## 3. Objectives & Scope

### Primary Objectives
1. **Geospatial Proximity Discovery:** Locate available, cooldown-cleared donors within 2 km, escalating automatically to 5 km and 10 km with ABO/Rh compatibility expansion.
2. **Automated Document Verification:** Validate uploaded hospital blood requisition slips locally via Multer and Tesseract.js OCR.
3. **Privacy-First Consent:** Encrypt user phone numbers using AES-256-CBC and mask identities across feeds, chats, and leaderboards.
4. **Medical Safety Screening:** Enforce a 4-question Vetting Bot health check and a strict 90-day post-donation cooldown.
5. **Live Tracking & Ephemeral Coordination:** Provide Swiggy/Zomato-style 4-stage tracking, Google Maps driving routes/ETA, and 24-hour auto-expiring chat.
6. **Verified Gamification:** Prevent fake donations using an in-person Hospital QR Check-In handshake before awarding Hero Honor points and generating `jsPDF` certificates.

---

## 4. Existing System vs. Proposed System

| Parameter | Traditional Blood Banks / Social Media | Blood Buddy (Proposed System) |
| :--- | :--- | :--- |
| **Discovery Speed** | Manual phone calls, static directories, slow word-of-mouth | Automated 2 km -> 5 km -> 10 km geospatial dispatch in seconds |
| **Privacy Protection** | Phone numbers posted publicly on social platforms | AES-256 encrypted phones; masked handles (`Rahul S. · Jabalpur`) |
| **Request Authenticity** | Unverified text messages; prone to misinformation | Multer + local Tesseract.js OCR scans requisition slips |
| **Donor Eligibility** | No pre-screening; donors may arrive ineligible | Mandatory 4-question Vetting Bot + 90-day cooldown lock |
| **Tracking & Panic Reduction** | No visibility into whether help is coming | 4-stage live status tracker + Google Maps route & ETA |
| **Low-Connectivity Support** | Requires continuous high-speed mobile data | Low-bandwidth SMS alert dispatch fallback with opt-in link |
| **Chat Retention** | Permanent chat logs / exposed personal WhatsApp numbers | Room-isolated Ephemeral Chat auto-deleted 24 hours post-completion |
| **Proof of Donation** | Honor system or paper receipts | Physical Hospital QR Handshake + instant `jsPDF` Certificate |

---

## 5. System Requirements & Technology Stack

### 5.1 Software & Library Stack
- **Frontend Framework:** React 19 + Vite 8 + TypeScript 7
- **Styling & Icons:** Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `motion`
- **Mapping & Routing:** `@vis.gl/react-google-maps` (Maps JavaScript API, `AdvancedMarker`, `Pin`, `Circle`, `InfoWindow`, Places API New `AutocompleteSuggestion` + `Place.fetchFields`, Routes API `Route.computeRoutes`)
- **Real-Time Client:** `socket.io-client`, `axios`
- **QR & PDF Utilities:** `qrcode` (QR generation), `html5-qrcode` (camera QR scanner + manual token fallback), `jspdf` (client-side A4 certificate PDF rendering)
- **Backend Runtime:** Node.js + Express 4 (`tsx` unified server entry point on port 3000)
- **Real-Time & Scheduling:** `socket.io`, `node-cron`
- **Security & Auth:** `jsonwebtoken` (JWT Bearer auth), `bcryptjs` (password hashing), Node `crypto` (`aes-256-cbc` phone encryption)
- **File Upload & OCR:** `multer`, `tesseract.js`
- **Persistence:** Self-contained JSON-backed `LocalGeoTtlStore` implementing Haversine `2dsphere`-equivalent spherical distance and 24-hour TTL pruning (with Mongoose `2dsphere` & TTL schema definitions documented for optional MongoDB deployment)

### 5.2 Hardware & Environment Requirements
- **Development/Server:** Any system with Node.js v18+, 2 GB RAM, port 3000 available.
- **Client Browser:** Modern Chrome, Edge, Firefox, or Safari with HTML5 Geolocation and optional WebRTC camera access for QR scanning.

---

## 6. System Architecture & Data Flow Diagrams

### 6.1 End-to-End System Architecture

```mermaid
flowchart TB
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
  API_Auth & Svc_Match & Svc_QR & WS_Room --> Data
```

### 6.2 Geospatial Matching & Radius Escalation Flowchart

```mermaid
flowchart TD
  Start(["Emergency Request Created"]) --> OCR["Run Tesseract.js OCR on Slip"]
  OCR --> InitSearch["Query Eligible Donors: Exact Group, <= 2 km, Available, Cooldown Expired"]
  InitSearch --> Emit2["Emit Socket 'new_blood_alert' + Log Low-Bandwidth SMS"]
  Emit2 --> CronWait{"Cron Tick (60s): Request Still ACTIVE?"}
  CronWait -- "No (DONOR_ACCEPTED / COMPLETED)" --> Done(["Stop Escalation"])
  CronWait -- "Yes, >= 5 mins & Radius < 5km" --> Expand5["Expand Radius to 5 km (Exact Group)"]
  Expand5 --> Notify5["Notify Newly Reached Donors (Socket + SMS)"]
  Notify5 --> CronWait
  CronWait -- "Yes, >= 10 mins & Radius < 10km" --> Expand10["Expand to 10 km + Activate ABO/Rh Compatible Matrix"]
  Expand10 --> Notify10["Notify Compatible Donors (e.g., O- Universal)"]
  Notify10 --> CronWait
```

### 6.3 Vetting Bot Medical Screening Flowchart

```mermaid
flowchart TD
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
  CheckDB -- Yes --> LockMatch["Assign matchedDonorId · Generate QR Token · Enter Match Room"]
```

### 6.4 Hospital QR Handshake & Hero Honor Flowchart

```mermaid
flowchart LR
  SeekerQR["Seeker Displays QR (verificationQrToken)"] --> DonorScan["Donor Arrives & Scans via Camera (html5-qrcode) or Manual Token"]
  DonorScan --> ServerCheck{"POST /verify-qr: Token Matches & Donor == matchedDonorId?"}
  ServerCheck -- Invalid --> Reject["400/403 Error · Keep DONOR_ACCEPTED"]
  ServerCheck -- Valid --> Complete["Mark COMPLETED + Stage QR_VERIFIED"]
  Complete --> Cooldown["Lock Donor nextEligibleDate = +90 Days"]
  Complete --> Honor["Award +100 honorPoints & Update Rank Tier"]
  Complete --> TTL["Set EphemeralChat expiresAt = +24 Hours"]
  Complete --> PDF["Unlock jsPDF Official Lifesaver Certificate"]
```

---

## 7. Database Design & Schema Architecture

The data model mirrors MongoDB's `2dsphere` geospatial and TTL index semantics (`server/models/mongooseSchemas.ts`) and is executed by `LocalGeoTtlStore` (`server/db/store.ts`) persisting to `data/bloodbuddy.db.json`.

### 7.1 `User` Collection
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `String` | Unique user identifier (`user-...`) |
| `name` / `maskedName` | `String` | Full name (private/certificate) and masked handle (`Rahul S. · Jabalpur`) |
| `email` | `String` | Unique lowercase login identifier |
| `passwordHash` | `String` | `bcryptjs` salted hash |
| `phoneEncrypted` | `String` | AES-256-CBC `ivHex:ciphertext` (never projected to client APIs) |
| `bloodGroup` | `Enum` | `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-` |
| `location` | `GeoJSON Point` | `{ type: 'Point', coordinates: [longitude, latitude] }` (`2dsphere` indexed) |
| `isAvailable` | `Boolean` | Opt-in availability toggle |
| `lastDonationDate` | `ISO Date \| null` | Timestamp of last verified donation |
| `nextEligibleDate` | `ISO Date` | Enforced 90-day donation cooldown or Vetting Bot deferral unlock date |
| `honorPoints` / `rank` | `Number` / `Enum` | Points (`+100` per verified donation); Rank (`Rookie`, `Lifesaver`, `Guardian`, `Legend`) |
| `donationCount` | `Number` | Total completed Hospital QR-verified donations |

### 7.2 `BloodRequest` Collection
| Field | Type | Description |
| :--- | :--- | :--- |
| `id` | `String` | Unique request identifier (`req-...`) |
| `seekerId` | `String` | Reference to creating User |
| `patientName` / `unitsNeeded` | `String` / `Number` | Patient reference and required packed RBC/whole blood units (1–6) |
| `requiredBloodGroup` | `Enum` | Target recipient blood type |
| `compatibleGroupsExpanded` | `Boolean` | Activated automatically at 10 km escalation tier |
| `hospitalName` / `hospitalLocation` | `String` / `GeoJSON Point` | Venue name and `[lng, lat]` coordinates |
| `requisitionSlipUrl` / `ocrExtractedText` | `String` | Uploaded slip path and Tesseract.js OCR output |
| `isSlipVerified` | `Boolean` | True when OCR detects blood group token or $\ge 2$ clinical keywords |
| `searchRadiusKm` | `Number` | Dynamic search radius (`2` -> `5` -> `10`) |
| `status` | `Enum` | `ACTIVE`, `DONOR_ACCEPTED`, `COMPLETED`, `EXPIRED` |
| `trackingStage` | `Enum` | `BROADCASTED`, `VETTING_CLEARED`, `EN_ROUTE`, `QR_VERIFIED` |
| `matchedDonorId` | `String \| null` | Assigned cleared donor ID |
| `verificationQrToken` | `String \| null` | Unique `BB-...` token revealed strictly to Seeker until scanned |
| `notifiedDonors` / `smsDispatchLog` | `Array` | Deduplicated notified donor IDs and low-bandwidth SMS dispatch records |

### 7.3 `EphemeralChat` & `DonationCertificate` Collections
- **`EphemeralChat`**: Stores `requestId`, `messages: [{ id, senderId, senderAlias, senderRole, text, timestamp }]`, and `expiresAt` (set to `completionTime + 24 hours` and pruned automatically every 60 seconds).
- **`DonationCertificate`**: Stores immutable certificate metadata (`certificateId`, `requestId`, `donorId`, `donorName`, `bloodGroup`, `hospitalName`, `patientName`, `issuedAt`, `pointsAwarded`).

---

## 8. Core Algorithms & Module Implementation

### 8.1 Haversine Spherical Proximity Query
In `server/utils/bloodCompatibility.ts`, `calculateDistanceKm(coordA, coordB)` computes the spherical great-circle distance between GeoJSON `[lng, lat]` pairs across Earth's mean radius ($R = 6371\text{ km}$):
$$\Delta\phi = \phi_2 - \phi_1, \quad \Delta\lambda = \lambda_2 - \lambda_1$$
$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$
$$d = 2R \cdot \text{atan2}(\sqrt{a}, \sqrt{1-a})$$

`LocalGeoTtlStore.queryNearbyDonors()` filters users where `isAvailable === true`, `nextEligibleDate <= now`, and `bloodGroup` is in the allowed list, then returns matches with $d \le \text{radiusKm}$ sorted ascending by distance.

### 8.2 ABO + Rh Red Blood Cell Compatibility Matrix
During the 10 km escalation stage (`compatibleGroupsExpanded = true`), `getCompatibleDonorGroups(recipientGroup)` expands matching beyond exact blood types while keeping the exact blood group first:
- `O-` <- `['O-']`
- `O+` <- `['O+', 'O-']`
- `A-` <- `['A-', 'O-']`
- `A+` <- `['A+', 'O-', 'O+', 'A-']`
- `B-` <- `['B-', 'O-']`
- `B+` <- `['B+', 'O-', 'O+', 'B-']`
- `AB-` <- `['AB-', 'O-', 'A-', 'B-']`
- `AB+` <- `['AB+', 'O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-']`

### 8.3 Hero Honor Rank Progression
Every verified Hospital QR Check-In awards `+100` Honor Points and recalculates rank via `calculateHonorRank()`:
- **Rookie:** `0 – 299` points
- **Lifesaver:** `300 – 699` points
- **Guardian:** `700 – 1,499` points
- **Legend:** `1,500+` points

---

## 9. Detailed Per-Function Engineering Reference

### Backend Modules
1. **`registerUserWithGeo` (`POST /api/auth/register`, `server/routes/api.ts`)**: Validates inputs and blood group enum, hashes password via `bcryptjs` (10 rounds), encrypts phone via `encryptPhone()`, generates `maskedName`, stores `[lng, lat]` GeoJSON coordinates, and returns a 7-day JWT.
2. **`authenticateJwt` & `projectPublicUser` (`server/middleware/auth.ts`)**: Validates `Authorization: Bearer <token>` headers and strips `passwordHash` and `phoneEncrypted` before serializing any user object.
3. **`verifyHospitalSlipOcr` (`server/services/ocrService.ts`)**: Processes Multer-saved requisition slip images (`<= 6 MB`) through `Tesseract.recognize(filePath, 'eng')` with a 15-second timeout guard; verifies presence of blood group tokens (e.g., `O+`, `O positive`) or $\ge 2$ clinical keywords (`blood`, `hospital`, `patient`, `requisition`, `icu`, `transfusion`).
4. **`broadcastEmergencyRequest` & `dispatchLowBandwidthSms` (`server/services/matchingService.ts`)**: Queries eligible donors within `2 km`, creates redacted low-bandwidth SMS alert records (`+91 ******2002`) with direct opt-in URLs, and emits `new_blood_alert` strictly to private donor Socket rooms (`user:<id>`).
5. **`escalateUnclaimedRequests` (`server/services/matchingService.ts`)**: Executed every 60 seconds by `node-cron` in `server.ts` (and manually via `POST /api/requests/:id/escalate`). Expands unclaimed `ACTIVE` requests to `5 km` after 5 minutes and `10 km + compatible blood groups` after 10 minutes, notifying only newly covered donors.
6. **`evaluateDonorVettingBot` & `acceptBloodRequest` (`server/services/matchingService.ts`)**: Evaluates the 4 medical safety questions. Any failure sets a calculated deferral (`2` days for alcohol, `14` days for fever/infection, `90` days for tattoo/antibiotics/recent donation), sets `isAvailable = false`, and blocks opt-in. Passing atomically locks `matchedDonorId`, sets `DONOR_ACCEPTED` / `VETTING_CLEARED`, creates a unique `BB-...` QR token, and initializes `EphemeralChat`.
7. **`verifyHospitalQrHandshake` (`server/services/matchingService.ts`)**: Verifies the scanned QR token against `verificationQrToken`, transitions the request to `COMPLETED` / `QR_VERIFIED`, locks the donor's `nextEligibleDate` for `+90 days`, awards `+100` honor points, schedules 24-hour `EphemeralChat` TTL deletion, inserts a `DonationCertificateRecord`, and broadcasts `donation_completed`.
8. **`registerSocketHandlers` (`server/socket/handlers.ts`)**: Manages `join_user_room`, `join_request_room`, `donor_location_update`, and idempotent `chat_message` deduplication (`clientMsgId`) inside isolated rooms.

### Frontend Modules
9. **`LiveEmergencyMap` (`src/components/LiveEmergencyMap.tsx`)**: Renders active hospital emergencies with color-coded `AdvancedMarker` + `Pin` elements, `InfoWindow` popups, and dynamic `<Circle>` radius overlays, falling back automatically to an SVG Geospatial Proximity Radar when offline or quota-limited.
10. **`RouteTrackerMap` (`src/components/RouteTrackerMap.tsx`)**: Uses `useMapsLibrary('routes')` and `Route.computeRoutes()` to compute live driving routes, polylines, bounds fitting, and ETA between donor and hospital without CORS issues or legacy `DirectionsService`.
11. **`HospitalAutocompleteInput` (`src/components/HospitalAutocompleteInput.tsx`)**: Uses Places API New (`AutocompleteSessionToken` + `AutocompleteSuggestion.fetchAutocompleteSuggestions` + `Place.fetchFields`) paired with quick-pick seeded Jabalpur hospitals.
12. **`EmergencyRequestForm` (`src/components/EmergencyRequestForm.tsx`)**: Captures patient/hospital metadata, provides an HTML5 Canvas **Generate Sample Slip** utility for instant OCR testing, and submits multipart form data.
13. **`VettingBotModal` (`src/components/VettingBotModal.tsx`)**: Interactive 4-question screening modal displaying inline deferral explanations if blocked or transitioning directly to the Match Room on clearance.
14. **`LiveMatchRoom` (`src/components/LiveMatchRoom.tsx`)**: Combines the 4-stage live tracker, `RouteTrackerMap`, real-time masked chat, Seeker QR code canvas (`qrcode`), Donor camera scanner (`html5-qrcode`) + manual token fallback, and certificate unlock.
15. **`generateLifesaverCertificatePdf` (`src/utils/certificatePdf.ts`)**: Generates and downloads a styled A4 landscape PDF certificate containing donor name, blood group, hospital, patient reference, verification seal, and unique certificate ID.
16. **`DonorDashboard`, `LeaderboardView` & `ArchitectureReportNotes`**: Provide eligibility countdowns, rank progress bars, SMS dispatch logs, privacy-masked rankings, and exportable Mermaid/ASCII academic documentation.

---

## 10. Privacy, Security & Medical Safety Controls

1. **Zero Public Phone Exposure:** Raw phone numbers are encrypted via AES-256-CBC (`encryptPhone`) and omitted from `projectPublicUser()`, feed queries, chat payloads, and leaderboard projections.
2. **QR Token Access Control:** `sanitizeRequestForViewer()` in `server/routes/api.ts` redacts `verificationQrToken` for everyone except the authenticated Seeker (`seekerId`), preventing remote donors from guessing or forging hospital arrival.
3. **Idempotent Socket Messaging & Room Isolation:** Chat messages validate participant membership (`seekerId` or `matchedDonorId`), enforce a 500-character limit, and deduplicate by `clientMsgId`.
4. **Enforced 90-Day Medical Cooldown:** Both `queryNearbyDonors()`, `PATCH /api/users/availability`, and `evaluateDonorVettingBot()` verify `nextEligibleDate <= currentDate`, preventing medically unsafe repeat donations.

---

## 11. User Interface & Module Walkthrough

1. **Live Feed (`Live Feed` tab):** Displays blood-group filter tabs, active emergency cards with `Verified Emergency` OCR status, `Respond to Request` and `Escalate` controls, paired beside the interactive Google Map.
2. **Demo Switcher Bar:** Allows single-window switching between seeded Seeker (`Ananya V.`) and nearby Donors (`Rahul S. O+ 1.1 km`, `Priya P. O- 3.4 km`, `Vikram T. B+ 1.6 km`) plus a one-click `Reset Seed Data` action.
3. **Request Blood (`Request Blood` tab):** Form with hospital search/selection, sample slip canvas generator, and live Tesseract OCR submission.
4. **Live Match Room (`Live Match` tab):** 4-stage progress cards, driving route map + ETA, Seeker QR display / Donor QR camera scanner, and real-time masked chat.
5. **Dashboard & Leaderboard:** Shows donor eligibility countdown, Honor rank progress bar, PDF certificate downloads, simulated SMS dispatch log, and masked community leaderboard.
6. **Report Notes (`Report Notes` tab):** Interactive reference containing copyable Mermaid/ASCII diagrams, per-function notes, and one-click Markdown export.

---

## 12. Testing, Seeding & Verification

### 12.1 Seeded Jabalpur Dataset (`server/seed.ts`)
Running `npx tsx server/seed.ts` (or automatic startup seeding) populates:
- **4 Seeded Hospitals:** NSCB Medical College, Seth Govind Das Victoria District Hospital, Marble City Hospital, Metro Super Speciality Hospital.
- **8 Geo-Distributed Users:** 1 Seeker (`Ananya Verma`) and 7 Donors (`O+`, `O-`, `B+`, `A+`, `AB+`, `A-`) spanning 1.1 km to 7.9 km radii, including one donor (`Sneha Kulkarni`) locked in a 90-day post-donation cooldown to verify eligibility filtering.
- **2 Active Requests & 2 Historical Certificates:** Ready for immediate end-to-end testing.

### 12.2 Verified Build & Runtime Checks
- **TypeScript Static Check:** `npm run lint` (`tsc --noEmit`) passed with 0 errors.
- **Production Bundle Build:** `npm run build` (`vite build`) compiled cleanly.
- **Live API Verification:** Confirmed `GET /api/requests` and `GET /api/leaderboard` return live seeded emergency records and privacy-masked rankings on port 3000.

---

## 13. Challenges, Limitations & Future Enhancements

### Challenges Addressed
- **Zero-Dependency Local Execution:** Eliminated external database setup blockers by implementing a persistent JSON-backed `LocalGeoTtlStore` with exact Haversine spherical distance and 24-hour TTL cleanup while retaining Mongoose schema compatibility.
- **Modern Google Maps SDK Compliance:** Avoided deprecated legacy services (`google.maps.Marker`, `DirectionsService`, `PlacesService`) in favor of `AdvancedMarkerElement`, `Route.computeRoutes()`, and `AutocompleteSuggestion` with automatic SVG Radar fallback.

### Limitations & Future Scope
1. **Live Carrier SMS & Push Notifications:** Integrate production Twilio SMS webhooks and Web Push / Firebase Cloud Messaging (FCM) for background mobile lock-screen alerts.
2. **Hospital Staff Portal:** Add a dedicated Blood Bank Verification Login so hospital technicians can countersign digital crossmatch results before QR generation.
3. **Clustered MongoDB Production Deployment:** Connect a managed MongoDB replica set via `MONGODB_URI` for horizontal scaling across multiple cities.

---

## 14. Conclusion

**Blood Buddy** demonstrates how real-time geospatial indexing, automated document OCR, privacy-preserving cryptography, and physical QR verification can work together in a cohesive full-stack architecture to save critical time during blood emergencies. By uniting automated radius escalation, medical vetting safeguards, Google Maps live routing, and verifiable Hero Honor incentives into a clean, responsive web application, the system provides a practical, privacy-first blueprint for community emergency response.
