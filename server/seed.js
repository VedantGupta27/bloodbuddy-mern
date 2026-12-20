import bcrypt from 'bcryptjs';
import { dbStore } from './db/store.js';
import { calculateHonorRank, encryptPhone, maskDisplayName } from './utils/bloodCompatibility.js';

/**
 * Seeded Hospitals in Jabalpur, India (center ~ 23.1686, 79.9339)
 * Note: Used strictly as initial sample emergency venues for immediate localhost testing.
 */
export const SEEDED_HOSPITALS = [
  {
    name: 'Netaji Subhash Chandra Bose Medical College & Hospital',
    shortName: 'NSCB Medical College',
    lat: 23.1492,
    lng: 79.8828,
  },
  {
    name: 'Seth Govind Das Victoria District Hospital',
    shortName: 'Victoria District Hospital',
    lat: 23.1687,
    lng: 79.9334,
  },
  {
    name: 'Marble City Hospital & Research Centre',
    shortName: 'Marble City Hospital',
    lat: 23.1636,
    lng: 79.9278,
  },
  {
    name: 'Metro Prime Super Speciality Hospital',
    shortName: 'Metro Super Speciality',
    lat: 23.1755,
    lng: 79.9182,
  },
];

/**
 * Function: buildSeedDataset
 * Purpose: Generates realistic seeded users (1 Seeker + 8 Donors spanning 2km, 5km, 10km rings),
 *          2 active blood requests, and 1 historical verified donation + PDF certificate.
 */
export function buildSeedDataset() {
  const passwordHash = bcrypt.hashSync('BloodBuddy123!', 10);
  const now = Date.now();
  const eligiblePast = new Date(now - 120 * 24 * 60 * 60 * 1000).toISOString();
  const recentLock = new Date(now + 68 * 24 * 60 * 60 * 1000).toISOString();
  const users = [
    {
      id: 'user-seeker-ananya',
      name: 'Ananya Verma',
      maskedName: maskDisplayName('Ananya Verma', 'Jabalpur'),
      email: 'ananya.seeker@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826011001'),
      city: 'Jabalpur',
      bloodGroup: 'A+',
      location: { type: 'Point', coordinates: [79.9334, 23.1687] },
      isAvailable: false,
      lastDonationDate: null,
      nextEligibleDate: eligiblePast,
      honorPoints: 100,
      rank: 'Rookie',
      donationCount: 1,
      deferralReason: null,
      createdAt: new Date(now - 20 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-rahul',
      name: 'Rahul Sharma',
      maskedName: maskDisplayName('Rahul Sharma', 'Jabalpur'),
      email: 'rahul.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826022002'),
      city: 'Jabalpur',
      bloodGroup: 'O+',
      // ~1.1 km from Victoria Hospital
      location: { type: 'Point', coordinates: [79.9415, 23.1742] },
      isAvailable: true,
      lastDonationDate: new Date(now - 140 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: eligiblePast,
      honorPoints: 720,
      rank: calculateHonorRank(720),
      donationCount: 7,
      deferralReason: null,
      createdAt: new Date(now - 180 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-priya',
      name: 'Priya Patel',
      maskedName: maskDisplayName('Priya Patel', 'Jabalpur'),
      email: 'priya.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826033003'),
      city: 'Jabalpur',
      bloodGroup: 'O-',
      // ~3.4 km from Victoria Hospital (caught at 5km or 10km compatibility expansion!)
      location: { type: 'Point', coordinates: [79.9032, 23.1571] },
      isAvailable: true,
      lastDonationDate: new Date(now - 110 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: eligiblePast,
      honorPoints: 1540,
      rank: calculateHonorRank(1540),
      donationCount: 15,
      deferralReason: null,
      createdAt: new Date(now - 365 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-vikram',
      name: 'Vikram Tiwari',
      maskedName: maskDisplayName('Vikram Tiwari', 'Jabalpur'),
      email: 'vikram.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826044004'),
      city: 'Jabalpur',
      bloodGroup: 'B+',
      // ~1.6 km from Victoria Hospital
      location: { type: 'Point', coordinates: [79.9218, 23.1782] },
      isAvailable: true,
      lastDonationDate: new Date(now - 190 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: eligiblePast,
      honorPoints: 340,
      rank: calculateHonorRank(340),
      donationCount: 3,
      deferralReason: null,
      createdAt: new Date(now - 240 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-meera',
      name: 'Meera Joshi',
      maskedName: maskDisplayName('Meera Joshi', 'Jabalpur'),
      email: 'meera.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826055005'),
      city: 'Jabalpur',
      bloodGroup: 'A+',
      // ~4.1 km from Victoria Hospital
      location: { type: 'Point', coordinates: [79.9685, 23.1865] },
      isAvailable: true,
      lastDonationDate: new Date(now - 105 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: eligiblePast,
      honorPoints: 410,
      rank: calculateHonorRank(410),
      donationCount: 4,
      deferralReason: null,
      createdAt: new Date(now - 200 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-arjun',
      name: 'Arjun Dubey',
      maskedName: maskDisplayName('Arjun Dubey', 'Jabalpur'),
      email: 'arjun.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826066006'),
      city: 'Jabalpur',
      bloodGroup: 'AB+',
      // ~6.5 km from Victoria Hospital
      location: { type: 'Point', coordinates: [79.8821, 23.1489] },
      isAvailable: true,
      lastDonationDate: null,
      nextEligibleDate: eligiblePast,
      honorPoints: 200,
      rank: calculateHonorRank(200),
      donationCount: 2,
      deferralReason: null,
      createdAt: new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-sneha',
      name: 'Sneha Kulkarni',
      maskedName: maskDisplayName('Sneha Kulkarni', 'Jabalpur'),
      email: 'sneha.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826077007'),
      city: 'Jabalpur',
      bloodGroup: 'O+',
      // ~7.9 km from Victoria Hospital (recently donated -> locked 90 days)
      location: { type: 'Point', coordinates: [79.9912, 23.2145] },
      isAvailable: false,
      lastDonationDate: new Date(now - 22 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: recentLock,
      honorPoints: 950,
      rank: calculateHonorRank(950),
      donationCount: 9,
      deferralReason: 'Mandatory 90-day post-donation recovery interval.',
      createdAt: new Date(now - 300 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'user-donor-kabir',
      name: 'Kabir Khan',
      maskedName: maskDisplayName('Kabir Khan', 'Jabalpur'),
      email: 'kabir.donor@bloodbuddy.demo',
      passwordHash,
      phoneEncrypted: encryptPhone('+91 9826088008'),
      city: 'Jabalpur',
      bloodGroup: 'A-',
      // ~1.4 km from Marble City Hospital
      location: { type: 'Point', coordinates: [79.9188, 23.1612] },
      isAvailable: true,
      lastDonationDate: new Date(now - 130 * 24 * 60 * 60 * 1000).toISOString(),
      nextEligibleDate: eligiblePast,
      honorPoints: 520,
      rank: calculateHonorRank(520),
      donationCount: 5,
      deferralReason: null,
      createdAt: new Date(now - 280 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
  const bloodRequests = [
    {
      id: 'req-victoria-o-pos',
      seekerId: 'user-seeker-ananya',
      seekerMaskedName: maskDisplayName('Ananya Verma', 'Jabalpur'),
      patientName: 'Rohan Verma',
      requiredBloodGroup: 'O+',
      compatibleGroupsExpanded: false,
      compatibleGroupsUsed: ['O+'],
      unitsNeeded: 2,
      hospitalName: 'Seth Govind Das Victoria District Hospital',
      hospitalLocation: { type: 'Point', coordinates: [79.9334, 23.1687] },
      requisitionSlipUrl: null,
      ocrExtractedText:
        'VICTORIA DISTRICT HOSPITAL JABALPUR — BLOOD BANK REQUISITION SLIP — Patient: Rohan Verma — Blood Group: O+ (O POSITIVE) — Units: 2 Packed RBC — Emergency Trauma Ward',
      ocrMatchedKeywords: ['o+', 'o positive', 'blood', 'hospital', 'patient', 'requisition'],
      isSlipVerified: true,
      searchRadiusKm: 2,
      status: 'ACTIVE',
      trackingStage: 'BROADCASTED',
      matchedDonorId: null,
      matchedDonorMaskedName: null,
      matchedDonorLocation: null,
      verificationQrToken: null,
      notifiedDonors: ['user-donor-rahul'],
      viewingDonorsCount: 2,
      createdAt: new Date(now - 2 * 60 * 1000).toISOString(),
      completedAt: null,
    },
    {
      id: 'req-marble-b-pos',
      seekerId: 'user-seeker-ananya',
      seekerMaskedName: maskDisplayName('Ananya Verma', 'Jabalpur'),
      patientName: 'Kavita Mishra',
      requiredBloodGroup: 'B+',
      compatibleGroupsExpanded: false,
      compatibleGroupsUsed: ['B+'],
      unitsNeeded: 1,
      hospitalName: 'Marble City Hospital & Research Centre',
      hospitalLocation: { type: 'Point', coordinates: [79.9278, 23.1636] },
      requisitionSlipUrl: null,
      ocrExtractedText:
        'MARBLE CITY HOSPITAL — URGENT TRANSFUSION REQUEST — Patient: Kavita Mishra — Required Blood Group: B+ — 1 Unit Whole Blood — ICU Desk',
      ocrMatchedKeywords: ['b+', 'blood', 'hospital', 'patient', 'transfusion', 'icu'],
      isSlipVerified: true,
      searchRadiusKm: 2,
      status: 'ACTIVE',
      trackingStage: 'BROADCASTED',
      matchedDonorId: null,
      matchedDonorMaskedName: null,
      matchedDonorLocation: null,
      verificationQrToken: null,
      notifiedDonors: ['user-donor-vikram'],
      viewingDonorsCount: 1,
      createdAt: new Date(now - 6 * 60 * 1000).toISOString(),
      completedAt: null,
    },
  ];
  const ephemeralChats = [];
  const certificates = [
    {
      certificateId: 'BB-CERT-8F29A1C4',
      requestId: 'req-hist-001',
      donorId: 'user-donor-rahul',
      donorName: 'Rahul Sharma',
      donorMaskedName: 'Rahul S. · Jabalpur',
      bloodGroup: 'O+',
      hospitalName: 'Netaji Subhash Chandra Bose Medical College & Hospital',
      patientName: 'Suresh Dubey',
      issuedAt: new Date(now - 140 * 24 * 60 * 60 * 1000).toISOString(),
      pointsAwarded: 100,
    },
    {
      certificateId: 'BB-CERT-4D17B9E2',
      requestId: 'req-hist-002',
      donorId: 'user-donor-priya',
      donorName: 'Priya Patel',
      donorMaskedName: 'Priya P. · Jabalpur',
      bloodGroup: 'O-',
      hospitalName: 'Seth Govind Das Victoria District Hospital',
      patientName: 'Neha Chouhan',
      issuedAt: new Date(now - 110 * 24 * 60 * 60 * 1000).toISOString(),
      pointsAwarded: 100,
    },
  ];
  return { users, bloodRequests, ephemeralChats, certificates };
}

/**
 * Function: seedDatabase
 * Purpose: Populates the database on first startup or resets it to demo state on demand.
 */
export async function seedDatabase(forceReset = false, options = {}) {
  if (forceReset || (await dbStore.isEmpty())) {
    const dataset = buildSeedDataset();
    await dbStore.replaceAll(dataset, options);
    return dataset;
  }
  return {
    users: await dbStore.getUsers(),
    bloodRequests: await dbStore.getRequests(),
    ephemeralChats: [],
    certificates: [],
  };
}

// Allow running directly with `npm run seed` (wipes the database and reloads demo data)
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirectRun) {
  const { default: dotenv } = await import('dotenv');
  dotenv.config();
  const { connectDB } = await import('./db/connect.js');
  const mongoose = (await import('mongoose')).default;
  try {
    await connectDB();
    const seeded = await seedDatabase(true);
    console.log(
      `Blood Buddy seed complete: ${seeded.users.length} users, ${seeded.bloodRequests.length} requests, ${seeded.certificates.length} certificates.`,
    );
  } catch (err) {
    console.error('Blood Buddy seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
