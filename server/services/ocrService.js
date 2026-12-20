import fs from 'fs';
import path from 'path';
import multer from 'multer';
import Tesseract from 'tesseract.js';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `slip-${uniqueSuffix}${safeExt}`);
  },
});

/**
 * Middleware: uploadSlipMiddleware
 * Purpose: Validates and persists uploaded hospital requisition slip images (max 6 MB, images only).
 */
export const uploadSlipMiddleware = multer({
  storage,
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files (PNG, JPG, WEBP) are accepted for requisition slips.'));
      return;
    }
    cb(null, true);
  },
});

const MEDICAL_KEYWORDS = [
  'blood',
  'hospital',
  'patient',
  'requisition',
  'transfusion',
  'unit',
  'units',
  'crossmatch',
  'ward',
  'icu',
  'emergency',
  'doctor',
  'dr.',
  'medical',
  'bank',
  'donor',
  'hemoglobin',
];

function buildBloodGroupTokens(group) {
  const base = group.slice(0, -1).toLowerCase();
  const sign = group.slice(-1);
  const signWord = sign === '+' ? 'positive' : 'negative';
  return [
    group.toLowerCase(),
    `${base} ${signWord}`,
    `${base}${signWord}`,
    `${base} ${sign === '+' ? 'pos' : 'neg'}`,
    `group ${group.toLowerCase()}`,
  ];
}

/**
 * Function: verifyHospitalSlipOcr
 * Purpose: Runs local Tesseract.js OCR on an uploaded requisition slip image and checks
 *          whether extracted text contains clinical keywords or the requested blood group.
 * Flowchart Node: [Slip Uploaded via Multer] -> [Tesseract.js OCR] -> [Keyword Match Check] -> [Set isSlipVerified]
 * Inputs: filePath (string), requiredBloodGroup (BloodGroup)
 * Returns: Promise<OcrVerificationResult>
 */
export async function verifyHospitalSlipOcr(filePath, requiredBloodGroup) {
  try {
    const recognitionPromise = Tesseract.recognize(filePath, 'eng');
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('OCR timeout')), 15000),
    );
    const result = await Promise.race([recognitionPromise, timeoutPromise]);
    const rawText = (result?.data?.text || '').trim();
    const confidence = Math.round(result?.data?.confidence ?? 0);
    const normalized = rawText.toLowerCase().replace(/\s+/g, ' ');
    const matchedKeywords = MEDICAL_KEYWORDS.filter((kw) => normalized.includes(kw));
    const bloodTokens = buildBloodGroupTokens(requiredBloodGroup);
    const matchedBlood = bloodTokens.filter((token) => normalized.includes(token));
    const allMatched = Array.from(new Set([...matchedBlood, ...matchedKeywords]));
    const isSlipVerified = matchedBlood.length > 0 || matchedKeywords.length >= 2;
    return {
      ocrExtractedText: rawText || 'No legible text detected on image.',
      matchedKeywords: allMatched,
      isSlipVerified,
      confidence,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'OCR worker unavailable';
    return {
      ocrExtractedText: `OCR processing fallback (${message}). Manual hospital desk review recommended.`,
      matchedKeywords: [],
      isSlipVerified: false,
      confidence: 0,
    };
  }
}
