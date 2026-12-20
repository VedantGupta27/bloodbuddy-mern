import crypto from 'crypto';

/**
 * ABO + Rh Red Blood Cell Compatibility Matrix.
 * Maps a recipient's required blood group to all medically compatible donor blood groups.
 */
const RECIPIENT_COMPATIBILITY_MAP = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

/**
 * Function: getCompatibleDonorGroups
 * Purpose: Resolves all medically compatible donor blood types for a target recipient blood group.
 * Flowchart Node: [Radius Escalation >= 10km] -> [Expand Compatibility Matrix]
 * Inputs: recipientGroup (BloodGroup)
 * Returns: BloodGroup[] (exact group first, followed by universal/compatible donor groups)
 */
export function getCompatibleDonorGroups(recipientGroup) {
  const compatible = RECIPIENT_COMPATIBILITY_MAP[recipientGroup] || [recipientGroup];
  // Put exact match first for priority ordering
  return [recipientGroup, ...compatible.filter((g) => g !== recipientGroup)];
}

/**
 * Function: canDonateTo
 * Purpose: Validates whether a donor blood group can safely transfuse to a recipient group.
 * Inputs: donorGroup (BloodGroup), recipientGroup (BloodGroup)
 * Returns: boolean
 */
export function canDonateTo(donorGroup, recipientGroup) {
  const allowed = RECIPIENT_COMPATIBILITY_MAP[recipientGroup] || [];
  return allowed.includes(donorGroup);
}

/**
 * Function: calculateDistanceKm
 * Purpose: Computes great-circle distance in kilometers between two GeoJSON [lng, lat] points
 *          using the Haversine formula (mirrors MongoDB 2dsphere spherical distance).
 * Inputs: coordA ([lng, lat]), coordB ([lng, lat])
 * Returns: number (distance in kilometers, rounded to 2 decimal places)
 */
export function calculateDistanceKm(coordA, coordB) {
  const [lng1, lat1] = coordA;
  const [lng2, lat2] = coordB;
  const earthRadiusKm = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

/**
 * Function: calculateHonorRank
 * Purpose: Maps accumulated Hero Honor points to progressive donor rank tiers.
 * Thresholds: Rookie (0-299), Lifesaver (300-699), Guardian (700-1499), Legend (1500+)
 */
export function calculateHonorRank(honorPoints) {
  if (honorPoints >= 1500) return 'Legend';
  if (honorPoints >= 700) return 'Guardian';
  if (honorPoints >= 300) return 'Lifesaver';
  return 'Rookie';
}

/**
 * Function: maskDisplayName
 * Purpose: Enforces privacy-first identity masking for feeds, chats, and leaderboards.
 * Example: ("Rahul Sharma", "Jabalpur") -> "Rahul S. · Jabalpur"
 */
export function maskDisplayName(fullName, city) {
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0] || 'Donor';
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1][0].toUpperCase()}.` : '';
  return `${first}${lastInitial} · ${city.trim() || 'Local'}`;
}

/**
 * Function: maskPhoneNumber
 * Purpose: Produces a redacted phone preview for simulated SMS dispatch logs without revealing digits.
 */
export function maskPhoneNumber(rawPhone) {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 4) return '+91 ******0000';
  return `+91 ******${digits.slice(-4)}`;
}

const RUNTIME_PHONE_KEY = crypto.randomBytes(32);

function getEncryptionKey() {
  const secret = process.env.PHONE_ENCRYPTION_KEY?.trim();
  if (!secret) return RUNTIME_PHONE_KEY;
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Function: encryptPhone
 * Purpose: Encrypts a donor/seeker phone number using AES-256-CBC before persisting to database.
 * Security Note: Ensures raw phone numbers are never stored in plaintext or leaked in API projections.
 */
export function encryptPhone(rawPhone) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', getEncryptionKey(), iv);
  let encrypted = cipher.update(rawPhone.trim(), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

/**
 * Function: decryptPhone
 * Purpose: Decrypts stored AES-256-CBC phone numbers strictly inside server-side SMS dispatch logic.
 */
export function decryptPhone(encryptedPhone) {
  try {
    const [ivHex, payload] = encryptedPhone.split(':');
    if (!ivHex || !payload) return '';
    const decipher = crypto.createDecipheriv(
      'aes-256-cbc',
      getEncryptionKey(),
      Buffer.from(ivHex, 'hex'),
    );
    let decrypted = decipher.update(payload, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch {
    return '';
  }
}
