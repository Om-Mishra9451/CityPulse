export type RoleName = 'CITIZEN' | 'MUNICIPAL_AUTHORITY' | 'FIELD_WORKER' | 'SUPER_ADMIN';

export type IssueCategory =
  | 'POTHOLE'
  | 'FALLEN_TREE'
  | 'OPEN_MANHOLE'
  | 'TRAFFIC_SIGNAL_FAILURE'
  | 'ROAD_DAMAGE'
  | 'WATERLOGGING'
  | 'STREETLIGHT'
  | 'ROAD_ACCIDENT'
  | 'TRAFFIC_PROBLEM'
  | 'ROAD_CONSTRUCTION'
  | 'DRAINAGE'
  | 'WATER_LEAKAGE'
  | 'GARBAGE'
  | 'OTHER';

export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IssueStatus =
  | 'REPORTED'
  | 'AI_ANALYZED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLUTION_SUBMITTED'
  | 'CITIZEN_VERIFICATION'
  | 'RESOLVED'
  | 'REOPENED'
  | 'REJECTED';

export type NewsCategory =
  | 'ALL'
  | 'ROAD_ACCIDENTS'
  | 'ROAD_INFRASTRUCTURE'
  | 'ROAD_CONSTRUCTION'
  | 'ROAD_REPAIRS'
  | 'TRAFFIC_ALERTS'
  | 'ROAD_SAFETY';

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  image: string;
  publishedAt: string;
  sourceName: string;
  sourceUrl?: string;
  category: NewsCategory;
  locationHint: string;
  accidentCategory?: string;
}

export interface NewsFeedResponse {
  configured: boolean;
  liveSource: boolean;
  category: NewsCategory;
  city: string;
  query?: string;
  totalArticles: number;
  articles: NewsArticle[];
  fetchedAt: string;
  errorMessage?: string | null;
}

export interface UserSummary {
  id: string | number;
  fullName: string;
  emailMasked: string;
  role: RoleName;
  departmentId?: number | null;
  departmentName?: string | null;
  zoneId?: number | null;
  zoneName?: string | null;
  isActive: boolean;
}

export interface PriorityBreakdown {
  totalScore: number;
  level: PriorityLevel;
  severityScore: number;
  safetyRiskScore: number;
  citizensAffectedScore: number;
  durationScore: number;
  proximityScore: number;
  supportScore: number;
  nearestSensitiveLandmark: string;
}

export interface IssueImage {
  id: number;
  stage: 'REPORT' | 'BEFORE' | 'AFTER' | 'VERIFICATION';
  url: string;
  createdAt: string;
}

export interface StatusHistoryItem {
  id: number;
  fromStatus?: IssueStatus | null;
  toStatus: IssueStatus;
  changedByRole: string;
  remarks?: string;
  createdAt: string;
}

export interface CivicIssue {
  id: number;
  trackingCode: string;
  title: string;
  description: string;
  category: IssueCategory;
  aiSuggestedCategory?: IssueCategory | null;
  severity: SeverityLevel;
  priorityLevel: PriorityLevel;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  status: IssueStatus;
  latitude: number;
  longitude: number;
  addressText?: string;
  zoneName?: string | null;
  zoneId?: number | null;
  departmentName?: string | null;
  departmentId?: number | null;
  assignedWorkerName?: string | null;
  assignedWorkerId?: string | number | null;
  reporterId?: string | null;
  citizensAffectedEstimate: number;
  supportCount: number;
  reopenCount: number;
  isDemoData: boolean;
  sourceLabel?: string;
  sourceUrl?: string;
  reporterDisplayLabel: string;
  phash?: string | null;
  verificationStatus?: string;
  slaDeadlineAt?: string | null;
  escalated?: boolean;
  escalationLevel?: number;
  images: IssueImage[];
  history: StatusHistoryItem[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
}

export interface DuplicateCandidate {
  issueId: number;
  trackingCode: string;
  title: string;
  category: IssueCategory;
  distanceMeters: number;
  similarityScore: number;
  reason: string;
  status: IssueStatus;
  supportCount: number;
}

export interface AiScanResult {
  model_version: string;
  predicted_category: IssueCategory;
  predicted_severity: SeverityLevel;
  confidence_score: number;
  generated_description: string;
  perceptual_hash: string;
  detected_objects: Array<{ label: string; confidence: number; region_hint: string }>;
  is_verified_fact: false;
  disclaimer: string;
}

export interface CityZone {
  id: number;
  cityName: string;
  stateName: string;
  zoneCode: string;
  name: string;
  centerLat: number;
  centerLng: number;
  populationEstimate?: number;
}

export interface Department {
  id: number;
  code: string;
  name: string;
  cityCode: string;
  contactEmail: string;
  slaHours: number;
  isActive: boolean;
}

export interface NotificationItem {
  id: number;
  issueId?: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface MonthlyTrendItem {
  month: string;
  reported: number;
  resolved: number;
  accidents: number;
}

export interface LocalityStatItem {
  locality: string;
  accidentCount: number;
  totalIssues: number;
}

export interface AnalyticsSummary {
  totalIssues: number;
  openIssues: number;
  resolvedIssues: number;
  reportedAccidents: number;
  resolutionRatePercent: number;
  avgResolutionHours: number;
  includesDemoData: boolean;
  zoneStats: Array<{
    zoneId: number;
    zoneCode: string;
    zoneName: string;
    openCount: number;
    resolvedCount: number;
    avgResolutionHours: number;
  }>;
  departmentPerformance: Array<{
    departmentId: number;
    code: string;
    name: string;
    slaHours: number;
    assignedCount: number;
    resolvedCount: number;
    avgResolutionHours: number;
    resolutionRatePercent: number;
  }>;
  categoryBreakdown: Array<{ category: IssueCategory; count: number }>;
  monthlyTrend: MonthlyTrendItem[];
  accidentsByLocality: LocalityStatItem[];
  aiWeeklyReport: {
    city: string;
    periodLabel: string;
    executiveSummary: string;
    hotspotHighlights: string[];
    recommendedActions: string[];
    isVerifiedFact: false;
    isDemoData: boolean;
    disclaimer?: string;
  };
}

export interface AuditLogItem {
  id: number;
  actorRole: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  createdAt: string;
}

export interface HospitalItem {
  id: number;
  name: string;
  locality: string;
  address: string;
  phoneNumber: string;
  traumaLevel: string;
  latitude: number;
  longitude: number;
  is24x7: boolean;
  distanceKm: number;
  googleMapsDirectionsUrl: string;
}

export interface BlackspotCluster {
  clusterId: string;
  stretchName: string;
  locality: string;
  latitude: number;
  longitude: number;
  accidentFrequency: number;
  verifiedHazardCount: number;
  totalIncidents: number;
  criticalCount: number;
  highCount: number;
  riskScore: number;
  riskLevel: PriorityLevel;
  adminVerifiedCount: number;
  citizenReportedCount: number;
  pilotSampleCount: number;
  isOfficialCertification: boolean;
  latestIncidentAt: string;
  issueIds: number[];
}

export interface BlackspotResponse {
  city: string;
  totalBlackspots: number;
  blackspots: BlackspotCluster[];
  localityStats: Array<{
    zoneId: number;
    zoneCode: string;
    locality: string;
    accidentCount: number;
    hazardCount: number;
    criticalCount: number;
    totalReports: number;
  }>;
  accidentHistory: Array<{
    id: number;
    trackingCode: string;
    title: string;
    locality: string;
    addressText: string;
    severity: SeverityLevel;
    status: IssueStatus;
    latitude: number;
    longitude: number;
    isDemoData: boolean;
    dataProvenance: 'PILOT_SAMPLE' | 'ADMIN_VERIFIED' | 'CITIZEN_REPORTED';
    createdAt: string;
  }>;
  isOfficialCertification: boolean;
  disclaimer: string;
}

export interface HazardAlertEvent {
  issueId: number;
  trackingCode: string;
  title: string;
  category: IssueCategory;
  severity: SeverityLevel;
  status: IssueStatus;
  locality: string;
  addressText: string;
  latitude: number;
  longitude: number;
  eventType: string;
  timestamp: string;
}

export const LUCKNOW_LOCALITIES = [
  'Gomti Nagar',
  'Hazratganj',
  'Aliganj',
  'Charbagh',
  'Indira Nagar',
  'Alambagh',
  'Chinhat',
  'Jankipuram',
  'Aminabad',
  'Mahanagar',
] as const;

export const HAZARD_REPORT_CATEGORIES: IssueCategory[] = [
  'POTHOLE',
  'FALLEN_TREE',
  'WATERLOGGING',
  'OPEN_MANHOLE',
  'ROAD_CONSTRUCTION',
  'ROAD_DAMAGE',
  'TRAFFIC_SIGNAL_FAILURE',
  'OTHER',
];

export const ROAD_REPORT_CATEGORIES: IssueCategory[] = [
  'POTHOLE',
  'FALLEN_TREE',
  'WATERLOGGING',
  'OPEN_MANHOLE',
  'ROAD_CONSTRUCTION',
  'ROAD_DAMAGE',
  'TRAFFIC_SIGNAL_FAILURE',
  'ROAD_ACCIDENT',
  'STREETLIGHT',
  'TRAFFIC_PROBLEM',
  'OTHER',
];

export const CATEGORY_LABELS: Record<IssueCategory, string> = {
  POTHOLE: 'Large Potholes',
  FALLEN_TREE: 'Fallen Trees',
  OPEN_MANHOLE: 'Open Manholes',
  TRAFFIC_SIGNAL_FAILURE: 'Traffic Signal Failures',
  ROAD_DAMAGE: 'Damaged Roads',
  WATERLOGGING: 'Waterlogging',
  STREETLIGHT: 'Broken Streetlights',
  ROAD_ACCIDENT: 'Road Accidents',
  TRAFFIC_PROBLEM: 'Traffic Congestion',
  ROAD_CONSTRUCTION: 'Road Construction Obstacles',
  DRAINAGE: 'Drainage Blockage',
  WATER_LEAKAGE: 'Water Pipeline Leak',
  GARBAGE: 'Roadside Obstruction / Waste',
  OTHER: 'Other Road Obstructions',
};

export const STATUS_LABELS: Record<IssueStatus, string> = {
  REPORTED: 'Reported',
  AI_ANALYZED: 'Under Review (AI)',
  UNDER_REVIEW: 'Under Review',
  VERIFIED: 'Verified',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  RESOLUTION_SUBMITTED: 'Resolution Submitted',
  CITIZEN_VERIFICATION: 'Citizen Verification',
  RESOLVED: 'Resolved',
  REOPENED: 'Reopened',
  REJECTED: 'Rejected',
};

export const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  ALL: 'All Road Updates',
  ROAD_ACCIDENTS: 'Road Accidents',
  ROAD_INFRASTRUCTURE: 'Road Infrastructure',
  ROAD_CONSTRUCTION: 'Road Construction',
  ROAD_REPAIRS: 'Road Repairs',
  TRAFFIC_ALERTS: 'Traffic Alerts',
  ROAD_SAFETY: 'Road Safety',
};

export type PotholeSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type PotholeStatus = 'Pending' | 'Verified' | 'In Progress' | 'Resolved' | 'Rejected';

export interface PotholeRecord {
  id: number;
  complaintCode?: string;
  userId?: string | null;
  title: string;
  roadName: string;
  locality: string;
  district: string;
  latitude: number;
  longitude: number;
  severity: PotholeSeverity;
  status: PotholeStatus;
  description: string;
  imageUrl?: string | null;
  adminRemarks?: string | null;
  reportedAt: string;
  updatedAt?: string;
  isDemo: boolean;
}

export interface PotholeRealtimePayload {
  event: 'CREATED' | 'UPDATED' | 'DELETED';
  pothole?: PotholeRecord;
  id?: number;
}
