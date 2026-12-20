# Blood Buddy — Architecture, Flowcharts & Function Notes

Reference document for academic reporting, system diagrams, and viva defense.

## 1. System Architecture Diagram (Mermaid)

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

## 2. Core Function Reference

- **Auth & Privacy (`server/middleware/auth.ts`, `server/utils/bloodCompatibility.ts`)**: `signUserJwt`, `authenticateJwt`, `projectPublicUser`, `encryptPhone`, `decryptPhone`, `maskDisplayName`, `maskPhoneNumber`.
- **Geospatial & Blood Compatibility (`server/utils/bloodCompatibility.ts`, `server/db/store.ts`)**: `getCompatibleDonorGroups`, `canDonateTo`, `calculateDistanceKm`, `queryNearbyDonors`.
- **OCR Slip Verification (`server/services/ocrService.ts`)**: `uploadSlipMiddleware`, `verifyHospitalSlipOcr`.
- **Matching, Cron Escalation & QR Handshake (`server/services/matchingService.ts`)**: `findNearbyEligibleDonors`, `dispatchLowBandwidthSms`, `broadcastEmergencyRequest`, `escalateUnclaimedRequests`, `evaluateDonorVettingBot`, `acceptBloodRequest`, `verifyHospitalQrHandshake`.
- **Real-Time Socket Rooms (`server/socket/handlers.ts`)**: `registerSocketHandlers` (`join_user_room`, `join_request_room`, `donor_location_update`, `chat_message` with idempotent deduplication).
- **Google Maps Platform UI (`src/components/LiveEmergencyMap.tsx`, `RouteTrackerMap.tsx`, `HospitalAutocompleteInput.tsx`)**: `@vis.gl/react-google-maps`, `AdvancedMarker`, `Circle`, `Route.computeRoutes()`, `AutocompleteSuggestion.fetchAutocompleteSuggestions()` + `Place.fetchFields()`.
- **Certificate Generation (`src/utils/certificatePdf.ts`)**: `generateLifesaverCertificatePdf` using `jsPDF`.

For interactive copyable Mermaid & ASCII flowcharts plus full step-by-step function specs, open the **Report Notes** tab inside the running web app and click **Export Full Report Notes (.md)**.
