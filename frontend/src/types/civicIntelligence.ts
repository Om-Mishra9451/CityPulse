import { IssueCategory, IssueStatus, RoleName } from './citypulse';

export type ReportGuardStatus =
  | 'Verified'
  | 'Pending verification'
  | 'Potential duplicate'
  | 'Suspicious'
  | 'Rejected after review';

export type AuthenticityStatus = 'Authentic' | 'Needs Review' | 'Suspicious Metadata';
export type GpsConsistencyStatus = 'Match' | 'Mismatch' | 'Unavailable';
export type SpamRiskLevel = 'Low' | 'Medium' | 'High';
export type HumanReviewStatus =
  | 'Not Required'
  | 'Pending Review'
  | 'Approved Verified'
  | 'Confirmed Duplicate'
  | 'Rejected After Review';

export interface ExifInspectionResult {
  hasExif: boolean;
  hasGps: boolean;
  photoLatitude: number | null;
  photoLongitude: number | null;
  cameraMake: string | null;
  cameraModel: string | null;
  softwareTag: string | null;
  capturedAt: string | null;
  fileSizeBytes: number;
  mimeType: string;
  notes: string;
}

export interface DuplicateMatchRecord {
  id: string;
  primaryIssueId: string;
  primaryIssueTitle: string;
  duplicateIssueId: string;
  duplicateIssueTitle: string;
  locality: string;
  category: IssueCategory | string;
  primaryStatus: IssueStatus | string;
  isPrimaryUnresolved: boolean;
  phashSimilarity: number;
  gpsDistanceMeters: number;
  sameCategory: boolean;
  duplicateProbability: number;
  reviewStatus: 'PENDING_REVIEW' | 'CONFIRMED_DUPLICATE' | 'NOT_DUPLICATE';
  detectedAt: string;
  isDemo?: boolean;
}

export interface ReportGuardVerification {
  id: string;
  issueId: string;
  issueTitle: string;
  reporterId: string;
  reporterName: string;
  locality: string;
  submittedCategory: IssueCategory | string;
  authenticityStatus: AuthenticityStatus;
  duplicateProbability: number;
  gpsConsistency: GpsConsistencyStatus;
  manipulationIndicators: string[];
  hazardClassification: string;
  aiConfidence: number;
  aiProvider: string;
  isSimulatedAi: boolean;
  spamRisk: SpamRiskLevel;
  overallConfidence: number;
  humanReviewStatus: HumanReviewStatus;
  verificationStatus: ReportGuardStatus;
  explanation: string;
  pHash: string | null;
  exif: ExifInspectionResult | null;
  matchedIssueId?: string | null;
  matchedDistanceMeters?: number | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  isDemo?: boolean;
}

export type TrustLevel =
  | 'Trusted Contributor'
  | 'Regular Contributor'
  | 'Needs Verification'
  | 'Restricted Account';

export type TrustEventType =
  | 'INITIAL_BASELINE'
  | 'VERIFIED_COMPLAINT'
  | 'INDEPENDENT_CONFIRMATION'
  | 'CONFIRMED_FALSE_COMPLAINT'
  | 'CONFIRMED_INTENTIONAL_SPAM'
  | 'CONFIRMED_DUPLICATE_SPAM'
  | 'PENALTY_REVERSAL';

export type AppealStatus = 'NONE' | 'PENDING_APPEAL' | 'REVERSED' | 'REJECTED';

export interface CivicScoreHistoryEntry {
  id: string;
  userId: string;
  userName: string;
  issueId?: string | null;
  issueTitle?: string | null;
  delta: number;
  scoreAfter: number;
  eventType: TrustEventType;
  reason: string;
  humanConfirmed: boolean;
  reviewedBy?: string | null;
  appealStatus: AppealStatus;
  appealNotes?: string | null;
  createdAt: string;
  isDemo?: boolean;
}

export interface CivicTrustProfile {
  userId: string;
  fullName: string;
  email: string;
  role: RoleName;
  locality: string;
  departmentName?: string;
  civicTrustScore: number;
  trustLevel: TrustLevel;
  verifiedComplaintsCount: number;
  confirmedAbuseCount: number;
  requiresAdditionalVerification: boolean;
  restrictedUntil: string | null;
  isDemo?: boolean;
}

export type ComplaintClass = 'INFRASTRUCTURE' | 'ACCOUNTABILITY';

export type AccountabilityFailureCategory =
  | 'NO_ACTION_TAKEN'
  | 'FALSE_RESOLUTION_MARKED'
  | 'FIELD_INSPECTION_NOT_CONDUCTED'
  | 'POOR_QUALITY_REPAIR'
  | 'REPEATEDLY_IGNORED'
  | 'UNPROFESSIONAL_BEHAVIOUR';

export type AccountabilityTicketStatus =
  | 'OPEN'
  | 'UNDER_REVIEW'
  | 'ACTION_ORDERED'
  | 'RESOLVED'
  | 'UNSUBSTANTIATED';

export interface AccountabilityTicket {
  id: string;
  linkedIssueId: string | null;
  linkedIssueTitle: string | null;
  reporterId: string;
  reporterName: string;
  locality: string;
  failureCategory: AccountabilityFailureCategory;
  description: string;
  evidenceNotes: string;
  evidenceUrl?: string | null;
  departmentName: string;
  assignedOfficerId?: string | null;
  assignedOfficerName?: string | null;
  status: AccountabilityTicketStatus;
  moderatorNotes?: string | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  isDemo?: boolean;
}

export interface AuthorityAssignmentRecord {
  id: string;
  issueId: string;
  departmentName: string;
  officerId: string;
  officerName: string;
  assignedBy: string;
  slaDeadlineAt: string;
  assignedAt: string;
  isOverdue: boolean;
  isDemo?: boolean;
}

export interface FieldInspectionRecord {
  id: string;
  issueId: string;
  issueTitle: string;
  locality: string;
  workerId: string;
  workerName: string;
  inspectionStatus: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'NO_SHOW_REPORTED';
  findings: string;
  repairProgressPct: number;
  beforePhotoUrl?: string | null;
  afterPhotoUrl?: string | null;
  inspectedAt: string;
  isDemo?: boolean;
}

export interface EnvironmentalAlertRecord {
  id: string;
  locality: string;
  roadName: string;
  hazardType: 'WATERLOGGING_PREDICTION' | 'WIND_TREE_FALL_RISK' | 'COMBINED_ROAD_HAZARD';
  riskLevel: 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE';
  advisoryMessage: string;
  source: 'Open-Meteo' | 'OSM Overpass + Open-Meteo' | 'DEMO DATA';
  weatherSnapshot: string;
  latitude: number;
  longitude: number;
  predictedAt: string;
  isDemo?: boolean;
}

export interface OverpassRoadWay {
  osmId: number;
  name: string;
  highwayType: string;
  surface?: string;
  lanes?: string;
  centerLat: number;
  centerLon: number;
  localityHint: string;
  source: 'OpenStreetMap Overpass' | 'Fallback Lucknow Network';
}

export interface NominatimAddressResult {
  displayName: string;
  road: string | null;
  suburb: string | null;
  city: string;
  postcode: string | null;
  latitude: number;
  longitude: number;
  source: 'Nominatim Live' | 'Local Lucknow Geocode Fallback';
  cached: boolean;
}
