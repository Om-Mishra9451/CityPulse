import { CivicIssue, IssueCategory } from '../types/citypulse';
import {
  AuthenticityStatus,
  DuplicateMatchRecord,
  ExifInspectionResult,
  GpsConsistencyStatus,
  HumanReviewStatus,
  ReportGuardStatus,
  ReportGuardVerification,
  SpamRiskLevel,
} from '../types/civicIntelligence';
import { haversineMeters } from './environmentalApiService';

const SUSPICIOUS_SOFTWARE_PATTERN = /(photoshop|gimp|snapseed|picsart|midjourney|dall-?e|stable\s*diffusion|firefly|remini)/i;
const UNRESOLVED_STATUSES = new Set(['REPORTED', 'VERIFIED', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'REOPENED']);

function readAscii(view: DataView, start: number, length: number): string {
  let out = '';
  for (let i = 0; i < length && start + i < view.byteLength; i += 1) {
    const code = view.getUint8(start + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (!den) return null;
  return num / den;
}

function parseDmsToDecimal(view: DataView, offset: number, littleEndian: boolean, ref: string): number | null {
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  const decimal = deg + min / 60 + sec / 3600;
  if (!Number.isFinite(decimal)) return null;
  return ref === 'S' || ref === 'W' ? -decimal : decimal;
}

function getIfdString(
  view: DataView,
  tiffStart: number,
  valueOffset: number,
  count: number
): string | null {
  if (count <= 0) return null;
  if (count <= 4) {
    return readAscii(view, valueOffset, count) || null;
  }
  return null;
}

/**
 * Lightweight browser-native JPEG EXIF reader (APP1/TIFF) for GPS & Software/Camera tags.
 * Missing EXIF or missing GPS never results in automatic fraud classification.
 */
export async function extractExifMetadataFromFile(file: File): Promise<ExifInspectionResult> {
  const baseResult: ExifInspectionResult = {
    hasExif: false,
    hasGps: false,
    photoLatitude: null,
    photoLongitude: null,
    cameraMake: null,
    cameraModel: null,
    softwareTag: null,
    capturedAt: null,
    fileSizeBytes: file.size,
    mimeType: file.type || 'image/unknown',
    notes: 'No EXIF metadata embedded (common on WhatsApp/web-compressed images — not treated as fraud).',
  };

  try {
    const slice = file.slice(0, Math.min(file.size, 131072));
    const buffer = typeof slice.arrayBuffer === 'function' ? await slice.arrayBuffer() : await file.arrayBuffer();
    if (buffer.byteLength < 12) return baseResult;

    const view = new DataView(buffer);
    if (view.getUint16(0, false) !== 0xffd8) {
      return {
        ...baseResult,
        notes: 'Non-JPEG upload or stripped header — metadata unavailable (not treated as fraud).',
      };
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;
      if (marker === 0xffe1) {
        const segmentLength = view.getUint16(offset, false);
        const exifHeader = readAscii(view, offset + 2, 4);
        if (exifHeader !== 'Exif') {
          offset += segmentLength;
          continue;
        }

        const tiffStart = offset + 8;
        if (tiffStart + 8 > view.byteLength) break;
        const endianTag = view.getUint16(tiffStart, false);
        const littleEndian = endianTag === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const ifd0Start = tiffStart + firstIfdOffset;
        if (ifd0Start + 2 > view.byteLength) break;

        const entries = view.getUint16(ifd0Start, littleEndian);
        let gpsIfdPointer: number | null = null;
        let exifIfdPointer: number | null = null;

        for (let i = 0; i < entries; i += 1) {
          const entryOffset = ifd0Start + 2 + i * 12;
          if (entryOffset + 12 > view.byteLength) break;
          const tag = view.getUint16(entryOffset, littleEndian);
          const type = view.getUint16(entryOffset + 2, littleEndian);
          const count = view.getUint32(entryOffset + 4, littleEndian);
          const rawValOffset = entryOffset + 8;
          const pointer = view.getUint32(rawValOffset, littleEndian);

          if (tag === 0x010f && type === 2) {
            baseResult.cameraMake = count <= 4 ? getIfdString(view, tiffStart, rawValOffset, count) : readAscii(view, tiffStart + pointer, count);
          } else if (tag === 0x0110 && type === 2) {
            baseResult.cameraModel = count <= 4 ? getIfdString(view, tiffStart, rawValOffset, count) : readAscii(view, tiffStart + pointer, count);
          } else if (tag === 0x0131 && type === 2) {
            baseResult.softwareTag = count <= 4 ? getIfdString(view, tiffStart, rawValOffset, count) : readAscii(view, tiffStart + pointer, count);
          } else if (tag === 0x0132 && type === 2) {
            baseResult.capturedAt = count <= 4 ? getIfdString(view, tiffStart, rawValOffset, count) : readAscii(view, tiffStart + pointer, count);
          } else if (tag === 0x8769) {
            exifIfdPointer = tiffStart + pointer;
          } else if (tag === 0x8825) {
            gpsIfdPointer = tiffStart + pointer;
          }
        }

        if (exifIfdPointer && exifIfdPointer + 2 <= view.byteLength) {
          const exifCount = view.getUint16(exifIfdPointer, littleEndian);
          for (let i = 0; i < exifCount; i += 1) {
            const entryOffset = exifIfdPointer + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOffset, littleEndian);
            const type = view.getUint16(entryOffset + 2, littleEndian);
            const count = view.getUint32(entryOffset + 4, littleEndian);
            const pointer = view.getUint32(entryOffset + 8, littleEndian);
            if (tag === 0x9003 && type === 2 && count > 4) {
              baseResult.capturedAt = readAscii(view, tiffStart + pointer, count) || baseResult.capturedAt;
            }
          }
        }

        let latRef = 'N';
        let lonRef = 'E';
        let latOffset: number | null = null;
        let lonOffset: number | null = null;

        if (gpsIfdPointer && gpsIfdPointer + 2 <= view.byteLength) {
          const gpsEntries = view.getUint16(gpsIfdPointer, littleEndian);
          for (let i = 0; i < gpsEntries; i += 1) {
            const entryOffset = gpsIfdPointer + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOffset, littleEndian);
            const count = view.getUint32(entryOffset + 4, littleEndian);
            const pointer = view.getUint32(entryOffset + 8, littleEndian);

            if (tag === 0x0001) {
              latRef = readAscii(view, entryOffset + 8, Math.min(4, count)) || 'N';
            } else if (tag === 0x0002 && count === 3) {
              latOffset = tiffStart + pointer;
            } else if (tag === 0x0003) {
              lonRef = readAscii(view, entryOffset + 8, Math.min(4, count)) || 'E';
            } else if (tag === 0x0004 && count === 3) {
              lonOffset = tiffStart + pointer;
            }
          }
        }

        if (latOffset !== null && lonOffset !== null) {
          const lat = parseDmsToDecimal(view, latOffset, littleEndian, latRef);
          const lon = parseDmsToDecimal(view, lonOffset, littleEndian, lonRef);
          if (lat !== null && lon !== null) {
            baseResult.hasGps = true;
            baseResult.photoLatitude = Number(lat.toFixed(6));
            baseResult.photoLongitude = Number(lon.toFixed(6));
          }
        }

        baseResult.hasExif = Boolean(
          baseResult.cameraMake ||
            baseResult.cameraModel ||
            baseResult.softwareTag ||
            baseResult.capturedAt ||
            baseResult.hasGps
        );
        baseResult.notes = baseResult.hasGps
          ? `EXIF camera ${baseResult.cameraMake || ''} ${baseResult.cameraModel || ''} with GPS coordinates extracted.`.trim()
          : baseResult.hasExif
            ? `EXIF metadata present (${baseResult.cameraMake || 'device'}${baseResult.softwareTag ? `, Software: ${baseResult.softwareTag}` : ''}), GPS tag absent (not treated as fraud).`
            : baseResult.notes;
        return baseResult;
      }

      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2) break;
      offset += segLen;
    }
  } catch {
    return baseResult;
  }

  return baseResult;
}

/**
 * Deterministic fallback hash if browser canvas cannot decode the image (e.g. headless test runner).
 */
export function computeDeterministicFallbackHash(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x27d4eb2f;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}`;
}

/**
 * 64-bit grayscale average perceptual hash (8x8 grid -> 16-hex-char string).
 */
export async function computeBrowserPerceptualHash(file: File): Promise<string> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return computeDeterministicFallbackHash(`${file.name}:${file.size}:${file.type}`);
  }

  let objectUrl: string | null = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const timer = setTimeout(() => reject(new Error('Image decode timeout')), 350);
      el.onload = () => {
        clearTimeout(timer);
        resolve(el);
      };
      el.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Image decode failed'));
      };
      el.src = objectUrl!;
    });

    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return computeDeterministicFallbackHash(`${file.name}:${file.size}`);
    }
    ctx.drawImage(img, 0, 0, 8, 8);
    const pixels = ctx.getImageData(0, 0, 8, 8).data;
    const grays: number[] = [];
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const gray = Math.round(pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114);
      grays.push(gray);
      total += gray;
    }
    const mean = total / 64;
    let hex = '';
    for (let nibble = 0; nibble < 16; nibble += 1) {
      let val = 0;
      for (let bit = 0; bit < 4; bit += 1) {
        const idx = nibble * 4 + bit;
        if (grays[idx] >= mean) {
          val |= 1 << (3 - bit);
        }
      }
      hex += val.toString(16);
    }
    return hex;
  } catch {
    return computeDeterministicFallbackHash(`${file.name}:${file.size}:${file.type}`);
  } finally {
    if (objectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export function computePhashSimilarityPct(hashA?: string | null, hashB?: string | null): number {
  if (!hashA || !hashB || hashA.length !== hashB.length) return 0;
  let dist = 0;
  for (let i = 0; i < hashA.length; i += 1) {
    const xorVal = parseInt(hashA[i], 16) ^ parseInt(hashB[i], 16);
    if (Number.isNaN(xorVal)) return 0;
    dist += xorVal.toString(2).split('1').length - 1;
  }
  const maxBits = hashA.length * 4;
  return Math.max(0, Math.min(100, Math.round(((maxBits - dist) / maxBits) * 100)));
}

export interface DuplicateCandidateInput {
  issueId: string;
  title: string;
  category: IssueCategory | string;
  latitude: number;
  longitude: number;
  pHash?: string | null;
}

export function detectDuplicateComplaints(
  target: DuplicateCandidateInput,
  existingIssues: CivicIssue[]
): {
  duplicateProbability: number;
  matches: DuplicateMatchRecord[];
  bestMatch: DuplicateMatchRecord | null;
} {
  const matches: DuplicateMatchRecord[] = [];

  for (const existing of existingIssues) {
    const existingIdStr = String(existing.id);
    if (existingIdStr === target.issueId) continue;

    const distanceMeters = Math.round(
      haversineMeters(target.latitude, target.longitude, existing.latitude, existing.longitude)
    );
    const sameCategory = existing.category === target.category;
    const isUnresolved = UNRESOLVED_STATUSES.has(existing.status);
    const phashSim = computePhashSimilarityPct(target.pHash, existing.phash);

    let probability = 0;
    if (distanceMeters <= 30 && sameCategory && isUnresolved) {
      probability = 80;
    } else if (distanceMeters <= 30 && sameCategory) {
      probability = 64;
    } else if (distanceMeters <= 30 && isUnresolved) {
      probability = 54;
    } else if (distanceMeters <= 120 && sameCategory && isUnresolved) {
      probability = 48;
    } else if (distanceMeters <= 250 && sameCategory && isUnresolved) {
      probability = 36;
    }

    if (phashSim >= 90) {
      probability = Math.max(probability, 90);
    } else if (phashSim >= 82) {
      probability = Math.max(probability, 72);
    }
    if (distanceMeters <= 30 && phashSim >= 80) {
      probability = Math.max(probability, 94);
    }

    if (probability >= 45 || (distanceMeters <= 30 && sameCategory)) {
      matches.push({
        id: `dup-${target.issueId}-${existingIdStr}`,
        primaryIssueId: existingIdStr,
        primaryIssueTitle: existing.title,
        duplicateIssueId: target.issueId,
        duplicateIssueTitle: target.title,
        locality: existing.zoneName || existing.addressText || 'Lucknow',
        category: existing.category,
        primaryStatus: existing.status,
        isPrimaryUnresolved: isUnresolved,
        phashSimilarity: phashSim,
        gpsDistanceMeters: distanceMeters,
        sameCategory,
        duplicateProbability: Math.min(99, probability),
        reviewStatus: 'PENDING_REVIEW',
        detectedAt: new Date().toISOString(),
      });
    }
  }

  matches.sort((a, b) => b.duplicateProbability - a.duplicateProbability);
  const bestMatch = matches[0] || null;
  return {
    duplicateProbability: bestMatch ? bestMatch.duplicateProbability : 0,
    matches,
    bestMatch,
  };
}

export interface HazardClassificationResult {
  hazardClassification: string;
  aiConfidence: number;
  aiProvider: string;
  isSimulatedAi: boolean;
}

const CATEGORY_DISPLAY: Record<string, string> = {
  POTHOLE: 'Deep Asphalt Pothole / Carriageway Crater',
  ROAD_DAMAGE: 'Surface Crack / Damaged Road Stretch',
  WATERLOGGING: 'Standing Water / Drainage Waterlogging',
  STREETLIGHT: 'Non-Functional Streetlight / Pole Hazard',
  FALLEN_TREE: 'Fallen Tree / Broken Branch Obstruction',
  GARBAGE: 'Roadside Debris / Waste Obstruction',
  OPEN_MANHOLE: 'Uncovered Manhole / Utility Trench',
  DRAINAGE: 'Blocked Stormwater Drain',
  TRAFFIC_SIGNAL_FAILURE: 'Traffic Signal Failure',
  TRAFFIC_PROBLEM: 'General Road Safety / Median Hazard',
};

export async function classifyRoadHazardImage(
  file: File | null,
  selectedCategory: IssueCategory | string,
  titleOrNotes = ''
): Promise<HazardClassificationResult> {
  const visionEndpoint = (import.meta.env.VITE_VISION_AI_URL as string | undefined)?.trim();

  if (file && visionEndpoint) {
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('category_hint', String(selectedCategory));
      const res = await fetch(visionEndpoint, { method: 'POST', body: form });
      if (res.ok) {
        const data = (await res.json()) as {
          detected_class?: string;
          confidence?: number;
          provider?: string;
        };
        if (data.detected_class) {
          return {
            hazardClassification: data.detected_class,
            aiConfidence: Number((data.confidence ?? 0.85).toFixed(2)),
            aiProvider: data.provider || 'Configured Vision API',
            isSimulatedAi: false,
          };
        }
      }
    } catch {
      // Fall back transparently to clearly labeled simulated classifier
    }
  }

  const hay = `${file?.name || ''} ${titleOrNotes}`.toLowerCase();
  let predicted = CATEGORY_DISPLAY[selectedCategory] || 'Road Infrastructure Hazard';
  let conf = 0.82;

  if (hay.includes('pothole') || hay.includes('gaddha')) {
    predicted = CATEGORY_DISPLAY.POTHOLE;
    conf = 0.89;
  } else if (hay.includes('water') || hay.includes('flood') || hay.includes('drain')) {
    predicted = CATEGORY_DISPLAY.WATERLOGGING;
    conf = 0.87;
  } else if (hay.includes('tree') || hay.includes('branch')) {
    predicted = CATEGORY_DISPLAY.FALLEN_TREE;
    conf = 0.88;
  } else if (hay.includes('light') || hay.includes('lamp') || hay.includes('dark')) {
    predicted = CATEGORY_DISPLAY.STREETLIGHT;
    conf = 0.84;
  }

  return {
    hazardClassification: `${predicted} [Simulated Classifier]`,
    aiConfidence: conf,
    aiProvider: 'ReportGuard Simulated Vision Classifier (No Vision API key configured)',
    isSimulatedAi: true,
  };
}

export interface RunReportGuardInput {
  issueId: string;
  issueTitle: string;
  description?: string;
  reporterId: string;
  reporterName: string;
  locality: string;
  category: IssueCategory | string;
  latitude: number;
  longitude: number;
  file?: File | null;
  pHashOverride?: string | null;
  exifOverride?: ExifInspectionResult | null;
  existingIssues: CivicIssue[];
}

export async function runReportGuardVerification(
  input: RunReportGuardInput
): Promise<{ verification: ReportGuardVerification; duplicateMatches: DuplicateMatchRecord[] }> {
  const exif =
    input.exifOverride ??
    (input.file
      ? await extractExifMetadataFromFile(input.file)
      : {
          hasExif: false,
          hasGps: false,
          photoLatitude: null,
          photoLongitude: null,
          cameraMake: null,
          cameraModel: null,
          softwareTag: null,
          capturedAt: null,
          fileSizeBytes: 0,
          mimeType: 'none',
          notes: 'Submitted without image attachment; queued for standard field verification.',
        });

  const pHash =
    input.pHashOverride ??
    (input.file ? await computeBrowserPerceptualHash(input.file) : null);

  const aiClass = await classifyRoadHazardImage(
    input.file ?? null,
    input.category,
    `${input.issueTitle} ${input.description || ''}`
  );

  const dupResult = detectDuplicateComplaints(
    {
      issueId: input.issueId,
      title: input.issueTitle,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      pHash,
    },
    input.existingIssues
  );

  const manipulationIndicators: string[] = [];

  if (exif.softwareTag && SUSPICIOUS_SOFTWARE_PATTERN.test(exif.softwareTag)) {
    manipulationIndicators.push(
      `Photo metadata contains editing/generative software tag "${exif.softwareTag}". Flagged for manual verification (not auto-rejected).`
    );
  }

  if (input.file && input.file.name && /(ai[_-]?gen|midjourney|edited|fake|stock)/i.test(input.file.name)) {
    manipulationIndicators.push(
      `Filename "${input.file.name}" suggests synthetic or re-saved stock imagery. Flagged for manual human check.`
    );
  }

  let gpsConsistency: GpsConsistencyStatus = 'Unavailable';
  if (exif.hasGps && exif.photoLatitude !== null && exif.photoLongitude !== null) {
    const gpsDelta = Math.round(
      haversineMeters(input.latitude, input.longitude, exif.photoLatitude, exif.photoLongitude)
    );
    if (gpsDelta <= 300) {
      gpsConsistency = 'Match';
    } else {
      gpsConsistency = 'Mismatch';
      manipulationIndicators.push(
        `Photo EXIF GPS differs from pinned report location by ${gpsDelta}m — may be uploaded later from another site, requires human verification.`
      );
    }
  }

  let authenticityStatus: AuthenticityStatus = 'Authentic';
  let verificationStatus: ReportGuardStatus = 'Pending verification';
  let spamRisk: SpamRiskLevel = 'Low';
  let humanReviewStatus: HumanReviewStatus = 'Pending Review';
  let overallConfidence = 79;

  // Safeguard: AI/metadata suspicion triggers Suspicious + Pending Review, NEVER automatic rejection or trust score penalty
  if (manipulationIndicators.length > 0) {
    authenticityStatus = 'Suspicious Metadata';
    verificationStatus = 'Suspicious';
    spamRisk = manipulationIndicators.length >= 2 ? 'High' : 'Medium';
    humanReviewStatus = 'Pending Review';
    overallConfidence = Math.max(28, 55 - manipulationIndicators.length * 10);
  } else if (dupResult.duplicateProbability >= 70) {
    authenticityStatus = 'Authentic';
    verificationStatus = 'Potential duplicate';
    spamRisk = 'Medium';
    humanReviewStatus = 'Pending Review';
    overallConfidence = 64;
  } else if (gpsConsistency === 'Match' && aiClass.aiConfidence >= 0.8) {
    authenticityStatus = 'Authentic';
    verificationStatus = 'Verified';
    spamRisk = 'Low';
    humanReviewStatus = 'Not Required';
    overallConfidence = 90;
  } else {
    authenticityStatus = exif.hasExif ? 'Authentic' : 'Needs Review';
    verificationStatus = 'Pending verification';
    spamRisk = 'Low';
    humanReviewStatus = 'Pending Review';
    overallConfidence = 76;
  }

  const explanationLines: string[] = [];
  if (gpsConsistency === 'Match') {
    explanationLines.push('Photo EXIF GPS aligns with the pinned Lucknow complaint location.');
  } else if (gpsConsistency === 'Unavailable') {
    explanationLines.push(
      'Photo EXIF GPS metadata is unavailable (standard after mobile messenger compression; never treated as fraud).'
    );
  } else {
    explanationLines.push('Photo EXIF GPS diverges from the pinned coordinates; human verifier review requested.');
  }

  if (dupResult.bestMatch) {
    explanationLines.push(
      `Matched against #${dupResult.bestMatch.primaryIssueId} (${dupResult.bestMatch.gpsDistanceMeters}m away, pHash similarity ${dupResult.bestMatch.phashSimilarity}%, ${dupResult.bestMatch.isPrimaryUnresolved ? 'existing unresolved complaint' : 'resolved complaint'}).`
    );
  } else {
    explanationLines.push('No duplicate complaint found within 20–30m radius or matching pHash cluster.');
  }

  if (manipulationIndicators.length > 0) {
    explanationLines.push(
      'Image indicators require human review before any status rejection or trust score impact.'
    );
  }

  const verification: ReportGuardVerification = {
    id: `rg-${input.issueId}`,
    issueId: input.issueId,
    issueTitle: input.issueTitle,
    reporterId: input.reporterId,
    reporterName: input.reporterName,
    locality: input.locality,
    submittedCategory: input.category,
    authenticityStatus,
    duplicateProbability: dupResult.duplicateProbability,
    gpsConsistency,
    manipulationIndicators,
    hazardClassification: aiClass.hazardClassification,
    aiConfidence: aiClass.aiConfidence,
    aiProvider: aiClass.aiProvider,
    isSimulatedAi: aiClass.isSimulatedAi,
    spamRisk,
    overallConfidence,
    humanReviewStatus,
    verificationStatus,
    explanation: explanationLines.join(' '),
    pHash,
    exif,
    matchedIssueId: dupResult.bestMatch?.primaryIssueId ?? null,
    matchedDistanceMeters: dupResult.bestMatch?.gpsDistanceMeters ?? null,
    createdAt: new Date().toISOString(),
  };

  return {
    verification,
    duplicateMatches: dupResult.matches,
  };
}
