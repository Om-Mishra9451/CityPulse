import { CivicIssue, IssueCategory, IssueStatus, SeverityLevel } from '../types/citypulse';
import { LUCKNOW_LOCALITY_COORDS } from '../services/environmentalApiService';
import {
  AccountabilityFailureCategory,
  AccountabilityTicket,
  AccountabilityTicketStatus,
  AuthorityAssignmentRecord,
  CivicScoreHistoryEntry,
  CivicTrustProfile,
  DuplicateMatchRecord,
  EnvironmentalAlertRecord,
  FieldInspectionRecord,
  ReportGuardVerification,
} from '../types/civicIntelligence';
import { getTrustLevelFromScore } from '../services/civicTrustService';

const DEMO_PLACEHOLDER_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#1e293b"/><rect x="30" y="190" width="420" height="80" rx="8" fill="#334155"/><ellipse cx="240" cy="225" rx="95" ry="26" fill="#0f172a"/><text x="24" y="42" fill="#f8fafc" font-family="sans-serif" font-size="18" font-weight="bold">DEMO DATA — Lucknow Civic Snapshot</text><text x="24" y="70" fill="#94a3b8" font-family="sans-serif" font-size="13">AI ReportGuard Inspection Sample</text></svg>'
  );

const nowMs = Date.now();
const hoursAgo = (h: number) => new Date(nowMs - h * 3600_000).toISOString();
const hoursFromNow = (h: number) => new Date(nowMs + h * 3600_000).toISOString();

// 15 Citizen Profiles across Lucknow localities
export const DEMO_CITIZEN_TRUST_PROFILES: CivicTrustProfile[] = [
  { userId: 'demo-cit-01', fullName: 'Aarav Mishra', email: 'aarav.mishra@demo.citypulse.in', role: 'CITIZEN', locality: 'Hazratganj', civicTrustScore: 92, trustLevel: getTrustLevelFromScore(92), verifiedComplaintsCount: 11, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-02', fullName: 'Priya Tiwari', email: 'priya.tiwari@demo.citypulse.in', role: 'CITIZEN', locality: 'Gomti Nagar', civicTrustScore: 86, trustLevel: getTrustLevelFromScore(86), verifiedComplaintsCount: 9, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-03', fullName: 'Rohan Srivastava', email: 'rohan.srivastava@demo.citypulse.in', role: 'CITIZEN', locality: 'Aliganj', civicTrustScore: 81, trustLevel: getTrustLevelFromScore(81), verifiedComplaintsCount: 7, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-04', fullName: 'Ananya Verma', email: 'ananya.verma@demo.citypulse.in', role: 'CITIZEN', locality: 'Indira Nagar', civicTrustScore: 74, trustLevel: getTrustLevelFromScore(74), verifiedComplaintsCount: 5, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-05', fullName: 'Vivek Pandey', email: 'vivek.pandey@demo.citypulse.in', role: 'CITIZEN', locality: 'Charbagh', civicTrustScore: 68, trustLevel: getTrustLevelFromScore(68), verifiedComplaintsCount: 4, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-06', fullName: 'Neha Shukla', email: 'neha.shukla@demo.citypulse.in', role: 'CITIZEN', locality: 'Aminabad', civicTrustScore: 64, trustLevel: getTrustLevelFromScore(64), verifiedComplaintsCount: 3, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-07', fullName: 'Siddharth Gupta', email: 'siddharth.gupta@demo.citypulse.in', role: 'CITIZEN', locality: 'Alambagh', civicTrustScore: 59, trustLevel: getTrustLevelFromScore(59), verifiedComplaintsCount: 2, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-08', fullName: 'Kavita Yadav', email: 'kavita.yadav@demo.citypulse.in', role: 'CITIZEN', locality: 'Mahanagar', civicTrustScore: 55, trustLevel: getTrustLevelFromScore(55), verifiedComplaintsCount: 2, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-09', fullName: 'Manish Tripathi', email: 'manish.tripathi@demo.citypulse.in', role: 'CITIZEN', locality: 'Vikas Nagar', civicTrustScore: 52, trustLevel: getTrustLevelFromScore(52), verifiedComplaintsCount: 1, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-10', fullName: 'Zoya Khan', email: 'zoya.khan@demo.citypulse.in', role: 'CITIZEN', locality: 'Chowk', civicTrustScore: 78, trustLevel: getTrustLevelFromScore(78), verifiedComplaintsCount: 6, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-11', fullName: 'Deepak Saxena', email: 'deepak.saxena@demo.citypulse.in', role: 'CITIZEN', locality: 'Hazratganj', civicTrustScore: 42, trustLevel: getTrustLevelFromScore(42), verifiedComplaintsCount: 1, confirmedAbuseCount: 1, requiresAdditionalVerification: true, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-12', fullName: 'Pooja Chauhan', email: 'pooja.chauhan@demo.citypulse.in', role: 'CITIZEN', locality: 'Gomti Nagar', civicTrustScore: 36, trustLevel: getTrustLevelFromScore(36), verifiedComplaintsCount: 0, confirmedAbuseCount: 1, requiresAdditionalVerification: true, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-13', fullName: 'Harshvardhan Singh', email: 'harsh.singh@demo.citypulse.in', role: 'CITIZEN', locality: 'Charbagh', civicTrustScore: 31, trustLevel: getTrustLevelFromScore(31), verifiedComplaintsCount: 1, confirmedAbuseCount: 1, requiresAdditionalVerification: true, restrictedUntil: null, isDemo: true },
  { userId: 'demo-cit-14', fullName: 'Ramesh Kumar (Spam Review)', email: 'ramesh.k@demo.citypulse.in', role: 'CITIZEN', locality: 'Alambagh', civicTrustScore: 15, trustLevel: getTrustLevelFromScore(15), verifiedComplaintsCount: 0, confirmedAbuseCount: 3, requiresAdditionalVerification: true, restrictedUntil: hoursFromNow(140), isDemo: true },
  { userId: 'demo-cit-15', fullName: 'Tarun Nigam', email: 'tarun.nigam@demo.citypulse.in', role: 'CITIZEN', locality: 'Indira Nagar', civicTrustScore: 84, trustLevel: getTrustLevelFromScore(84), verifiedComplaintsCount: 8, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
];

// 5 Authority Profiles
export const DEMO_AUTHORITY_PROFILES: CivicTrustProfile[] = [
  { userId: 'demo-auth-01', fullName: 'Er. Rajeshwar Dubey', email: 'lmc.central@demo.citypulse.in', role: 'MUNICIPAL_AUTHORITY', locality: 'Hazratganj', departmentName: 'Lucknow Municipal Corporation (LMC)', civicTrustScore: 95, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-auth-02', fullName: 'Er. Shalini Agarwal', email: 'pwd.lucknow@demo.citypulse.in', role: 'MUNICIPAL_AUTHORITY', locality: 'Gomti Nagar', departmentName: 'PWD Lucknow', civicTrustScore: 94, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-auth-03', fullName: 'Er. Farhan Siddiqui', email: 'lda.infra@demo.citypulse.in', role: 'MUNICIPAL_AUTHORITY', locality: 'Indira Nagar', departmentName: 'Lucknow Development Authority (LDA)', civicTrustScore: 90, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-auth-04', fullName: 'Insp. Mahendra Awasthi', email: 'traffic.lko@demo.citypulse.in', role: 'MUNICIPAL_AUTHORITY', locality: 'Charbagh', departmentName: 'Lucknow Traffic & Road Safety', civicTrustScore: 91, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-auth-05', fullName: 'Er. Pratibha Joshi', email: 'jalkal.lko@demo.citypulse.in', role: 'MUNICIPAL_AUTHORITY', locality: 'Aminabad', departmentName: 'Jal Kal & Drainage Wing', civicTrustScore: 89, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
];

// 8 Field Worker Profiles
export const DEMO_FIELD_WORKER_PROFILES: CivicTrustProfile[] = [
  { userId: 'demo-fw-01', fullName: 'Suresh Yadav (Zone 1)', email: 'fw.suresh@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Hazratganj', departmentName: 'Lucknow Municipal Corporation (LMC)', civicTrustScore: 88, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-02', fullName: 'Dinesh Verma (Gomti Unit)', email: 'fw.dinesh@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Gomti Nagar', departmentName: 'PWD Lucknow', civicTrustScore: 85, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-03', fullName: 'Kamlesh Maurya (North Squad)', email: 'fw.kamlesh@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Aliganj', departmentName: 'Lucknow Municipal Corporation (LMC)', civicTrustScore: 82, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-04', fullName: 'Imran Ansari (Indira Team)', email: 'fw.imran@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Indira Nagar', departmentName: 'Lucknow Development Authority (LDA)', civicTrustScore: 80, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-05', fullName: 'Santosh Rawat (Charbagh)', email: 'fw.santosh@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Charbagh', departmentName: 'PWD Lucknow', civicTrustScore: 76, trustLevel: 'Regular Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-06', fullName: 'Pankaj Kashyap (Drainage)', email: 'fw.pankaj@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Aminabad', departmentName: 'Jal Kal & Drainage Wing', civicTrustScore: 83, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-07', fullName: 'Ajay Pal (Alambagh Crew)', email: 'fw.ajay@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Alambagh', departmentName: 'Lucknow Traffic & Road Safety', civicTrustScore: 79, trustLevel: 'Regular Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
  { userId: 'demo-fw-08', fullName: 'Naresh Chauhan (Chowk Old City)', email: 'fw.naresh@demo.citypulse.in', role: 'FIELD_WORKER', locality: 'Chowk', departmentName: 'Lucknow Municipal Corporation (LMC)', civicTrustScore: 84, trustLevel: 'Trusted Contributor', verifiedComplaintsCount: 0, confirmedAbuseCount: 0, requiresAdditionalVerification: false, restrictedUntil: null, isDemo: true },
];

interface IssueBlueprint {
  id: number;
  title: string;
  description: string;
  category: IssueCategory;
  severity: SeverityLevel;
  status: IssueStatus;
  localityIdx: number;
  latOffset: number;
  lonOffset: number;
  deptIdx: number;
  workerIdx: number;
  citizenIdx: number;
  createdHoursAgo: number;
  slaHoursDelta: number; // negative => overdue
  phash: string;
  verificationStatus: 'Verified' | 'Pending verification' | 'Potential duplicate' | 'Suspicious' | 'Rejected after review';
  escalated?: boolean;
  reopenCount?: number;
}

const BLUEPRINTS: IssueBlueprint[] = [
  // 10 Completed (RESOLVED / CLOSED) complaints
  { id: 9001, title: 'Asphalt pothole patched near Hazratganj Crossing', description: 'Deep pothole adjacent to metro gate 2 cold-mix patched and compacted. [DEMO DATA]', category: 'POTHOLE', severity: 'HIGH', status: 'RESOLVED', localityIdx: 0, latOffset: 0.0004, lonOffset: -0.0003, deptIdx: 0, workerIdx: 0, citizenIdx: 0, createdHoursAgo: 120, slaHoursDelta: 10, phash: 'f0e0d0c0b0a09080', verificationStatus: 'Verified' },
  { id: 9002, title: 'Stormwater drain desilted on Lohia Path ramp', description: 'Choked catch basin cleared before monsoon peak. [DEMO DATA]', category: 'DRAINAGE', severity: 'HIGH', status: 'RESOLVED', localityIdx: 1, latOffset: 0.0008, lonOffset: 0.0005, deptIdx: 4, workerIdx: 5, citizenIdx: 1, createdHoursAgo: 110, slaHoursDelta: 12, phash: 'e1d1c1b1a1918171', verificationStatus: 'Verified' },
  { id: 9003, title: 'LED streetlight pole restored in Sector H Aliganj', description: 'Replaced damaged luminaire arm and underground cable joint. [DEMO DATA]', category: 'STREETLIGHT', severity: 'MEDIUM', status: 'RESOLVED', localityIdx: 2, latOffset: -0.0005, lonOffset: 0.0007, deptIdx: 0, workerIdx: 2, citizenIdx: 2, createdHoursAgo: 98, slaHoursDelta: 6, phash: 'd2c2b2a292827262', verificationStatus: 'Verified' },
  { id: 9004, title: 'Broken gulley grating replaced in Indira Nagar B-Block', description: 'Cast-iron grate welded flush with carriageway. [DEMO DATA]', category: 'OPEN_MANHOLE', severity: 'CRITICAL', status: 'RESOLVED', localityIdx: 3, latOffset: 0.0006, lonOffset: -0.0004, deptIdx: 2, workerIdx: 3, citizenIdx: 3, createdHoursAgo: 140, slaHoursDelta: 24, phash: 'c3b3a39383736353', verificationStatus: 'Verified' },
  { id: 9005, title: 'Charbagh Bus Stand exit crater resurfaced', description: 'Hot-mix resurfacing completed overnight cleanly. [DEMO DATA]', category: 'ROAD_DAMAGE', severity: 'HIGH', status: 'RESOLVED', localityIdx: 4, latOffset: -0.0003, lonOffset: 0.0002, deptIdx: 1, workerIdx: 4, citizenIdx: 4, createdHoursAgo: 105, slaHoursDelta: 18, phash: 'b4a4948474645444', verificationStatus: 'Verified' },
  { id: 9006, title: 'Aminabad Ghanta Ghar alley waterlogging pumped', description: 'High-capacity suction unit cleared standing water. [DEMO DATA]', category: 'WATERLOGGING', severity: 'HIGH', status: 'RESOLVED', localityIdx: 5, latOffset: 0.0002, lonOffset: 0.0006, deptIdx: 4, workerIdx: 5, citizenIdx: 5, createdHoursAgo: 92, slaHoursDelta: 15, phash: 'a595857565554535', verificationStatus: 'Verified' },
  { id: 9007, title: 'Fallen Gulmohar branch cleared near Phoenix United', description: 'Trimmed and cleared carriageway blocking branches. [DEMO DATA]', category: 'FALLEN_TREE', severity: 'HIGH', status: 'RESOLVED', localityIdx: 6, latOffset: 0.0007, lonOffset: -0.0008, deptIdx: 3, workerIdx: 6, citizenIdx: 6, createdHoursAgo: 88, slaHoursDelta: 8, phash: '9686766656463626', verificationStatus: 'Verified' },
  { id: 9008, title: 'Mahanagar Gol Market intersection signal controller reset', description: 'Red-amber-green phase timer calibrated cleanly. [DEMO DATA]', category: 'TRAFFIC_SIGNAL_FAILURE', severity: 'HIGH', status: 'RESOLVED', localityIdx: 7, latOffset: -0.0004, lonOffset: -0.0005, deptIdx: 3, workerIdx: 1, citizenIdx: 7, createdHoursAgo: 132, slaHoursDelta: 14, phash: '8777675747372717', verificationStatus: 'Verified' },
  { id: 9009, title: 'Vikas Nagar Ring Road edge collapse stabilized', description: 'Shoulder compacted with WBM and bitumen seal coat. [DEMO DATA]', category: 'ROAD_DAMAGE', severity: 'MEDIUM', status: 'RESOLVED', localityIdx: 8, latOffset: 0.0009, lonOffset: 0.0002, deptIdx: 1, workerIdx: 2, citizenIdx: 8, createdHoursAgo: 96, slaHoursDelta: 12, phash: '7868584838281808', verificationStatus: 'Verified' },
  { id: 9010, title: 'Chowk Victoria Street utility pit slab installed', description: 'Precast RCC slab placed and barricading removed. [DEMO DATA]', category: 'OPEN_MANHOLE', severity: 'CRITICAL', status: 'RESOLVED', localityIdx: 9, latOffset: -0.0002, lonOffset: 0.0003, deptIdx: 0, workerIdx: 7, citizenIdx: 9, createdHoursAgo: 100, slaHoursDelta: 20, phash: '69594939291909f9', verificationStatus: 'Verified' },

  // 5 Overdue complaints (SLA passed, still open / assigned / reopened / escalated)
  { id: 9011, title: 'OVERDUE: Severe crater beside Janpath Market entry', description: 'Two-wheeler skids reported twice; repair pending past 72h SLA. [DEMO DATA]', category: 'POTHOLE', severity: 'CRITICAL', status: 'ASSIGNED', localityIdx: 0, latOffset: 0.0011, lonOffset: 0.0004, deptIdx: 0, workerIdx: 0, citizenIdx: 0, createdHoursAgo: 118, slaHoursDelta: -42, phash: 'f1e2d3c4b5a69788', verificationStatus: 'Verified', escalated: true },
  { id: 9012, title: 'OVERDUE: Recurring knee-deep waterlogging at Patrakarpuram', description: 'Drainage relief valve unopened during squall; past SLA. [DEMO DATA]', category: 'WATERLOGGING', severity: 'CRITICAL', status: 'REOPENED', localityIdx: 1, latOffset: -0.0011, lonOffset: 0.0012, deptIdx: 4, workerIdx: 1, citizenIdx: 1, createdHoursAgo: 145, slaHoursDelta: -68, phash: 'e2d3c4b5a6978879', verificationStatus: 'Verified', escalated: true, reopenCount: 2 },
  { id: 9013, title: 'OVERDUE: Charbagh Railway Station approach lane sunken patch', description: 'Heavy bus load cracked concrete joint; overdue inspection. [DEMO DATA]', category: 'ROAD_DAMAGE', severity: 'HIGH', status: 'IN_PROGRESS', localityIdx: 4, latOffset: 0.0005, lonOffset: -0.0009, deptIdx: 1, workerIdx: 4, citizenIdx: 4, createdHoursAgo: 108, slaHoursDelta: -36, phash: 'd3c4b5a69788796a', verificationStatus: 'Verified', escalated: true },
  { id: 9014, title: 'OVERDUE: Dark stretch — 9 streetlights out on Munshipulia Flyover', description: 'Night visibility hazard unaddressed after SLA expiry. [DEMO DATA]', category: 'STREETLIGHT', severity: 'HIGH', status: 'VERIFIED', localityIdx: 3, latOffset: -0.0008, lonOffset: 0.0011, deptIdx: 2, workerIdx: 3, citizenIdx: 14, createdHoursAgo: 96, slaHoursDelta: -24, phash: 'c4b5a69788796a5b', verificationStatus: 'Verified', escalated: true },
  { id: 9015, title: 'OVERDUE: Open storm manhole near Nahariya Chauraha', description: 'Marked Resolved falsely earlier without cover placement; reopened & overdue. [DEMO DATA]', category: 'OPEN_MANHOLE', severity: 'CRITICAL', status: 'REOPENED', localityIdx: 6, latOffset: -0.0009, lonOffset: 0.0006, deptIdx: 0, workerIdx: 6, citizenIdx: 6, createdHoursAgo: 130, slaHoursDelta: -52, phash: 'b5a69788796a5b4c', verificationStatus: 'Verified', escalated: true, reopenCount: 1 },

  // 15 Active + Duplicate-cluster + Suspicious-review complaints (total 30 infrastructure complaints)
  { id: 9016, title: 'Duplicate candidate: Pothole near Hazratganj Metro Gate 1', description: 'Uploaded ~18m from #9011 crater with similar angle. [DEMO DATA]', category: 'POTHOLE', severity: 'HIGH', status: 'REPORTED', localityIdx: 0, latOffset: 0.00118, lonOffset: 0.00045, deptIdx: 0, workerIdx: 0, citizenIdx: 3, createdHoursAgo: 18, slaHoursDelta: 30, phash: 'f1e2d3c4b5a69789', verificationStatus: 'Potential duplicate' },
  { id: 9017, title: 'Duplicate candidate: Patrakarpuram Crossing waterlogging', description: 'Same junction waterlogging photo submitted 21m away. [DEMO DATA]', category: 'WATERLOGGING', severity: 'CRITICAL', status: 'REPORTED', localityIdx: 1, latOffset: -0.00102, lonOffset: 0.00126, deptIdx: 4, workerIdx: 1, citizenIdx: 5, createdHoursAgo: 16, slaHoursDelta: 32, phash: 'e2d3c4b5a6978878', verificationStatus: 'Potential duplicate' },
  { id: 9018, title: 'Duplicate candidate: Charbagh approach sunken asphalt', description: 'Near-identical pHash and 14m GPS overlap with #9013. [DEMO DATA]', category: 'ROAD_DAMAGE', severity: 'HIGH', status: 'REPORTED', localityIdx: 4, latOffset: 0.00055, lonOffset: -0.00084, deptIdx: 1, workerIdx: 4, citizenIdx: 7, createdHoursAgo: 15, slaHoursDelta: 33, phash: 'd3c4b5a69788796b', verificationStatus: 'Potential duplicate' },
  { id: 9019, title: 'Duplicate candidate: Munshipulia flyover streetlight outage', description: 'Repeated report within 25m of #9014. [DEMO DATA]', category: 'STREETLIGHT', severity: 'HIGH', status: 'REPORTED', localityIdx: 3, latOffset: -0.00075, lonOffset: 0.00102, deptIdx: 2, workerIdx: 3, citizenIdx: 8, createdHoursAgo: 12, slaHoursDelta: 36, phash: 'c4b5a69788796a5a', verificationStatus: 'Potential duplicate' },
  { id: 9020, title: 'Duplicate candidate: Nahariya Chauraha uncovered pit', description: 'Reported 19m from #9015 open manhole. [DEMO DATA]', category: 'OPEN_MANHOLE', severity: 'CRITICAL', status: 'REPORTED', localityIdx: 6, latOffset: -0.00084, lonOffset: 0.00054, deptIdx: 0, workerIdx: 6, citizenIdx: 2, createdHoursAgo: 11, slaHoursDelta: 37, phash: 'b5a69788796a5b4d', verificationStatus: 'Potential duplicate' },
  { id: 9021, title: 'Aliganj Purania Crossing broken divider & kerb', description: 'Damaged median bricks spilling into right lane. [DEMO DATA]', category: 'TRAFFIC_PROBLEM', severity: 'MEDIUM', status: 'ASSIGNED', localityIdx: 2, latOffset: 0.0008, lonOffset: -0.0006, deptIdx: 3, workerIdx: 2, citizenIdx: 2, createdHoursAgo: 28, slaHoursDelta: 20, phash: 'a69788796a5b4c3d', verificationStatus: 'Verified' },
  { id: 9022, title: 'Duplicate candidate: Purania Crossing divider debris', description: '22m offset from #9021 same hazard cluster. [DEMO DATA]', category: 'TRAFFIC_PROBLEM', severity: 'MEDIUM', status: 'REPORTED', localityIdx: 2, latOffset: 0.00088, lonOffset: -0.00052, deptIdx: 3, workerIdx: 2, citizenIdx: 9, createdHoursAgo: 9, slaHoursDelta: 39, phash: 'a69788796a5b4c3c', verificationStatus: 'Potential duplicate' },
  { id: 9023, title: 'Chowk Akbari Gate overhead cable & branch sag', description: 'Leaning neem limb after gusty winds. [DEMO DATA]', category: 'FALLEN_TREE', severity: 'HIGH', status: 'IN_PROGRESS', localityIdx: 9, latOffset: 0.0006, lonOffset: 0.0009, deptIdx: 0, workerIdx: 7, citizenIdx: 9, createdHoursAgo: 22, slaHoursDelta: 26, phash: '9788796a5b4c3d2e', verificationStatus: 'Verified' },
  { id: 9024, title: 'Duplicate candidate: Akbari Gate leaning tree branch', description: '24m distance duplicate check triggered against #9023. [DEMO DATA]', category: 'FALLEN_TREE', severity: 'HIGH', status: 'REPORTED', localityIdx: 9, latOffset: 0.00066, lonOffset: 0.00081, deptIdx: 0, workerIdx: 7, citizenIdx: 1, createdHoursAgo: 8, slaHoursDelta: 40, phash: '9788796a5b4c3d2f', verificationStatus: 'Potential duplicate' },
  { id: 9025, title: 'Mahanagar Kapoorthala drain overflow onto lane', description: 'Needs suction clearance; duplicate also filed nearby. [DEMO DATA]', category: 'WATERLOGGING', severity: 'HIGH', status: 'VERIFIED', localityIdx: 7, latOffset: 0.0003, lonOffset: 0.0007, deptIdx: 4, workerIdx: 5, citizenIdx: 7, createdHoursAgo: 30, slaHoursDelta: 18, phash: '88796a5b4c3d2e1f', verificationStatus: 'Verified' },
  // 5 Suspicious Review Queue examples (NEVER auto-rejected or auto-penalized!)
  { id: 9026, title: 'SUSPICIOUS REVIEW: Alleged sinkhole near Sikandarbagh', description: 'EXIF Software tag "Adobe Photoshop 25.0" & 1.8 km GPS mismatch flagged for human verification. [DEMO DATA]', category: 'POTHOLE', severity: 'CRITICAL', status: 'REPORTED', localityIdx: 0, latOffset: -0.0014, lonOffset: 0.0013, deptIdx: 1, workerIdx: 0, citizenIdx: 10, createdHoursAgo: 14, slaHoursDelta: 34, phash: '1122334455667788', verificationStatus: 'Suspicious' },
  { id: 9027, title: 'SUSPICIOUS REVIEW: Flooded street image in Gomti Nagar Ext', description: 'EXIF GPS points 4.2 km away in Barabanki; queued for manual reviewer confirmation. [DEMO DATA]', category: 'WATERLOGGING', severity: 'HIGH', status: 'REPORTED', localityIdx: 1, latOffset: 0.0016, lonOffset: -0.0012, deptIdx: 4, workerIdx: 1, citizenIdx: 11, createdHoursAgo: 13, slaHoursDelta: 35, phash: '2233445566778899', verificationStatus: 'Suspicious' },
  { id: 9028, title: 'SUSPICIOUS REVIEW: Fallen pole near Vikas Nagar Sector 4', description: 'Snapseed edit header detected; held in human verification queue without score penalty. [DEMO DATA]', category: 'FALLEN_TREE', severity: 'HIGH', status: 'REPORTED', localityIdx: 8, latOffset: -0.0012, lonOffset: -0.0009, deptIdx: 0, workerIdx: 2, citizenIdx: 12, createdHoursAgo: 10, slaHoursDelta: 38, phash: '33445566778899aa', verificationStatus: 'Suspicious' },
  { id: 9029, title: 'SUSPICIOUS REVIEW: Streetlight damage claim Aminabad', description: 'Filename indicates stock download; awaiting authority site inspection. [DEMO DATA]', category: 'STREETLIGHT', severity: 'MEDIUM', status: 'REPORTED', localityIdx: 5, latOffset: -0.0013, lonOffset: 0.0005, deptIdx: 0, workerIdx: 5, citizenIdx: 13, createdHoursAgo: 7, slaHoursDelta: 41, phash: '445566778899aabb', verificationStatus: 'Suspicious' },
  { id: 9030, title: 'SUSPICIOUS REVIEW: Duplicate Kapurthala drain flood photo', description: 'Re-compressed edited photo 19m from #9025; held for manual verification. [DEMO DATA]', category: 'WATERLOGGING', severity: 'HIGH', status: 'REPORTED', localityIdx: 7, latOffset: 0.00039, lonOffset: 0.00078, deptIdx: 4, workerIdx: 5, citizenIdx: 10, createdHoursAgo: 6, slaHoursDelta: 42, phash: '88796a5b4c3d2e1e', verificationStatus: 'Suspicious' },
];

export const DEMO_CIVIC_ISSUES: CivicIssue[] = BLUEPRINTS.map((bp) => {
  const loc = LUCKNOW_LOCALITY_COORDS[bp.localityIdx % LUCKNOW_LOCALITY_COORDS.length];
  const dept = DEMO_AUTHORITY_PROFILES[bp.deptIdx % DEMO_AUTHORITY_PROFILES.length];
  const worker = DEMO_FIELD_WORKER_PROFILES[bp.workerIdx % DEMO_FIELD_WORKER_PROFILES.length];
  const citizen = DEMO_CITIZEN_TRUST_PROFILES[bp.citizenIdx % DEMO_CITIZEN_TRUST_PROFILES.length];
  const createdAt = hoursAgo(bp.createdHoursAgo);
  const resolvedAt = bp.status === 'RESOLVED' ? hoursAgo(Math.max(4, bp.createdHoursAgo - 36)) : null;

  return {
    id: bp.id,
    trackingCode: `LKO-${bp.id}`,
    title: bp.title,
    description: bp.description,
    category: bp.category,
    aiSuggestedCategory: bp.category,
    severity: bp.severity,
    priorityLevel: bp.severity === 'CRITICAL' ? 'CRITICAL' : bp.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
    priorityScore: bp.severity === 'CRITICAL' ? 91 : bp.severity === 'HIGH' ? 76 : 58,
    priorityBreakdown: {
      totalScore: bp.severity === 'CRITICAL' ? 91 : bp.severity === 'HIGH' ? 76 : 58,
      level: bp.severity === 'CRITICAL' ? 'CRITICAL' : bp.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
      severityScore: 28,
      safetyRiskScore: 24,
      citizensAffectedScore: 16,
      durationScore: bp.slaHoursDelta < 0 ? 15 : 8,
      proximityScore: 8,
      supportScore: 6,
      nearestSensitiveLandmark: `${loc.name} Arterial Junction`,
    },
    status: bp.status,
    latitude: Number((loc.lat + bp.latOffset).toFixed(6)),
    longitude: Number((loc.lng + bp.lonOffset).toFixed(6)),
    addressText: `${loc.name}, Lucknow, Uttar Pradesh`,
    zoneName: loc.name,
    zoneId: bp.localityIdx + 1,
    departmentName: dept.departmentName || 'Lucknow Municipal Corporation (LMC)',
    departmentId: bp.deptIdx + 1,
    assignedWorkerName: worker.fullName,
    assignedWorkerId: worker.userId,
    reporterId: citizen.userId,
    citizensAffectedEstimate: 320,
    supportCount: bp.escalated ? 19 : 7,
    reopenCount: bp.reopenCount ?? 0,
    isDemoData: true,
    sourceLabel: 'DEMO DATA',
    reporterDisplayLabel: `${citizen.fullName} (${citizen.trustLevel}) [DEMO]`,
    phash: bp.phash,
    verificationStatus: bp.verificationStatus,
    slaDeadlineAt: hoursFromNow(bp.slaHoursDelta),
    escalated: Boolean(bp.escalated),
    escalationLevel: bp.escalated ? 1 : 0,
    images: [
      {
        id: bp.id * 10 + 1,
        stage: 'REPORT',
        url: DEMO_PLACEHOLDER_PHOTO,
        createdAt,
      },
      ...(resolvedAt
        ? [
            {
              id: bp.id * 10 + 2,
              stage: 'AFTER' as const,
              url: DEMO_PLACEHOLDER_PHOTO,
              createdAt: resolvedAt,
            },
          ]
        : []),
    ],
    history: [
      {
        id: bp.id * 100 + 1,
        fromStatus: null,
        toStatus: 'REPORTED',
        changedByRole: 'CITIZEN',
        remarks: 'Citizen submitted complaint with geotagged evidence [DEMO DATA].',
        createdAt,
      },
      ...(bp.status !== 'REPORTED'
        ? [
            {
              id: bp.id * 100 + 2,
              fromStatus: 'REPORTED' as const,
              toStatus: bp.status,
              changedByRole: 'AUTHORITY',
              remarks: `Department status updated to ${bp.status} [DEMO DATA].`,
              createdAt: hoursAgo(Math.max(2, bp.createdHoursAgo - 12)),
            },
          ]
        : []),
    ],
    createdAt,
    updatedAt: resolvedAt || hoursAgo(Math.max(1, bp.createdHoursAgo - 8)),
    resolvedAt,
  };
});

export const DEMO_VERIFICATIONS: ReportGuardVerification[] = BLUEPRINTS.map((bp, idx) => {
  const issue = DEMO_CIVIC_ISSUES[idx];
  const citizen = DEMO_CITIZEN_TRUST_PROFILES[bp.citizenIdx % DEMO_CITIZEN_TRUST_PROFILES.length];
  const isSuspicious = bp.verificationStatus === 'Suspicious';
  const isDup = bp.verificationStatus === 'Potential duplicate';
  const indicators = isSuspicious
    ? [
        bp.id === 9026
          ? 'EXIF Software tag "Adobe Photoshop 25.0" + 1.8km GPS offset (pending human review).'
          : bp.id === 9027
            ? 'EXIF GPS location diverges by 4.2km from pinned Lucknow ward (pending human review).'
            : bp.id === 9028
              ? 'EXIF Software tag "Snapseed 2.22" detected; requires manual check.'
              : bp.id === 9029
                ? 'Filename suggests re-uploaded stock image; manual verification queued.'
                : 'Edited re-save detected near #9025 cluster; human review requested.',
      ]
    : [];

  return {
    id: `rg-${bp.id}`,
    issueId: String(bp.id),
    issueTitle: bp.title,
    reporterId: citizen.userId,
    reporterName: citizen.fullName,
    locality: issue.zoneName || 'Lucknow',
    submittedCategory: bp.category,
    authenticityStatus: isSuspicious ? 'Suspicious Metadata' : 'Authentic',
    duplicateProbability: isDup ? 88 : bp.id === 9030 ? 84 : 11,
    gpsConsistency: bp.id === 9026 || bp.id === 9027 ? 'Mismatch' : bp.id === 9029 ? 'Unavailable' : 'Match',
    manipulationIndicators: indicators,
    hazardClassification: `${bp.category.replace(/_/g, ' ')} [Simulated Classifier]`,
    aiConfidence: isSuspicious ? 0.61 : 0.89,
    aiProvider: 'ReportGuard Simulated Vision Classifier',
    isSimulatedAi: true,
    spamRisk: isSuspicious ? 'High' : isDup ? 'Medium' : 'Low',
    overallConfidence: isSuspicious ? 41 : isDup ? 63 : 91,
    humanReviewStatus: isSuspicious || isDup ? 'Pending Review' : 'Not Required',
    verificationStatus: bp.verificationStatus,
    explanation: isSuspicious
      ? `${indicators[0]} Never auto-penalized until confirmed by human moderator.`
      : isDup
        ? 'High 64-bit pHash & <= 25m GPS similarity to an existing unresolved Lucknow complaint.'
        : 'EXIF GPS matches pinned ward and pHash is unique across active clusters.',
    pHash: bp.phash,
    exif: {
      hasExif: bp.id !== 9029,
      hasGps: bp.id !== 9029,
      photoLatitude: bp.id === 9029 ? null : issue.latitude,
      photoLongitude: bp.id === 9029 ? null : issue.longitude,
      cameraMake: bp.id === 9029 ? null : 'Xiaomi / Redmi Note',
      cameraModel: bp.id === 9029 ? null : '2312DRA50I',
      softwareTag: bp.id === 9026 ? 'Adobe Photoshop 25.0' : bp.id === 9028 ? 'Snapseed 2.22' : null,
      capturedAt: issue.createdAt,
      fileSizeBytes: 412800,
      mimeType: 'image/jpeg',
      notes: bp.id === 9029 ? 'EXIF stripped (not treated as automatic fraud).' : 'JPEG APP1 metadata inspected.',
    },
    createdAt: issue.createdAt,
    isDemo: true,
  };
});

// 8 Duplicate Examples
const DUP_PAIRS: Array<[number, number, number, number, number]> = [
  [9011, 9016, 94, 18, 92],
  [9012, 9017, 92, 21, 90],
  [9013, 9018, 91, 14, 89],
  [9014, 9019, 93, 25, 88],
  [9015, 9020, 90, 19, 87],
  [9021, 9022, 89, 22, 85],
  [9023, 9024, 92, 24, 89],
  [9025, 9030, 88, 19, 84],
];

export const DEMO_DUPLICATE_MATCHES: DuplicateMatchRecord[] = DUP_PAIRS.map(([primId, dupId, phashSim, distM, prob], idx) => {
  const prim = DEMO_CIVIC_ISSUES.find((i) => i.id === primId)!;
  const dup = DEMO_CIVIC_ISSUES.find((i) => i.id === dupId)!;
  return {
    id: `demo-dup-${idx + 1}`,
    primaryIssueId: String(prim.id),
    primaryIssueTitle: prim.title,
    duplicateIssueId: String(dup.id),
    duplicateIssueTitle: dup.title,
    locality: prim.zoneName || 'Hazratganj',
    category: prim.category,
    primaryStatus: prim.status,
    isPrimaryUnresolved: prim.status !== 'RESOLVED' && prim.status !== 'REJECTED',
    phashSimilarity: phashSim,
    gpsDistanceMeters: distM,
    sameCategory: true,
    duplicateProbability: prob,
    reviewStatus: 'PENDING_REVIEW',
    detectedAt: dup.createdAt,
    isDemo: true,
  };
});

// 10 Accountability Complaints across Lucknow authorities
const TICKET_SPECS: Array<{
  id: string;
  issueId: number;
  failureCategory: AccountabilityFailureCategory;
  description: string;
  evidenceNotes: string;
  status: AccountabilityTicketStatus;
  hoursOld: number;
}> = [
  { id: 'ACC-101', issueId: 9011, failureCategory: 'NO_ACTION_TAKEN', description: 'Zero barricading or repair crew deployed at Janpath crater for 4+ days past SLA. [DEMO DATA]', evidenceNotes: 'Attached timestamped morning & evening photos showing unchanged pothole.', status: 'UNDER_REVIEW', hoursOld: 28 },
  { id: 'ACC-102', issueId: 9015, failureCategory: 'FALSE_RESOLUTION_MARKED', description: 'Ticket marked Resolved briefly without placing manhole slab near Nahariya Chauraha. [DEMO DATA]', evidenceNotes: 'Geotagged photo taken 2 hours after Resolved notification shows open pit.', status: 'ACTION_ORDERED', hoursOld: 34 },
  { id: 'ACC-103', issueId: 9012, failureCategory: 'REPEATEDLY_IGNORED', description: 'Same Patrakarpuram drain choke reopened twice without desilting pump deployment. [DEMO DATA]', evidenceNotes: 'Two prior complaint IDs linked with recurring ankle-deep stagnation.', status: 'OPEN', hoursOld: 19 },
  { id: 'ACC-104', issueId: 9013, failureCategory: 'FIELD_INSPECTION_NOT_CONDUCTED', description: 'Status moved to In Progress remotely; site CCTV & commuters saw no inspection visit. [DEMO DATA]', evidenceNotes: 'No inspection photo uploaded in field log prior to SLA breach.', status: 'UNDER_REVIEW', hoursOld: 26 },
  { id: 'ACC-105', issueId: 9001, failureCategory: 'POOR_QUALITY_REPAIR', description: 'Cold-mix patch started loosening along edge after light evening shower (before follow-up resealing). [DEMO DATA]', evidenceNotes: 'Loose aggregate photo submitted for quality audit.', status: 'RESOLVED', hoursOld: 70 },
  { id: 'ACC-106', issueId: 9014, failureCategory: 'NO_ACTION_TAKEN', description: 'Munshipulia flyover 9-pole outage creating severe night accident hazard; SLA expired 24h ago. [DEMO DATA]', evidenceNotes: 'Night dashcam clip snapshot confirming total darkness on stretch.', status: 'OPEN', hoursOld: 15 },
  { id: 'ACC-107', issueId: 9023, failureCategory: 'FIELD_INSPECTION_NOT_CONDUCTED', description: 'Storm branch inspection delayed 20 hours near busy Akbari Gate junction. [DEMO DATA]', evidenceNotes: 'Witness timestamped photo attached.', status: 'UNDER_REVIEW', hoursOld: 11 },
  { id: 'ACC-108', issueId: 9005, failureCategory: 'POOR_QUALITY_REPAIR', description: 'Uneven patch height causing braking bounce outside Charbagh gate. [DEMO DATA]', evidenceNotes: 'Level check photo attached; authority ordered skim leveling.', status: 'ACTION_ORDERED', hoursOld: 44 },
  { id: 'ACC-109', issueId: 9025, failureCategory: 'UNPROFESSIONAL_BEHAVIOUR', description: 'Citizen caller reported abrupt disconnection on helpline follow-up without ticket ID log. [DEMO DATA]', evidenceNotes: 'Call time 11:42 IST + complaint tracking ID logged for supervisory review.', status: 'UNDER_REVIEW', hoursOld: 22 },
  { id: 'ACC-110', issueId: 9009, failureCategory: 'REPEATEDLY_IGNORED', description: 'Shoulder erosion earlier required 3 reminders before WBM compaction commenced. [DEMO DATA]', evidenceNotes: 'Historical timeline gap documented; corrective crew finished patch.', status: 'RESOLVED', hoursOld: 80 },
];

export const DEMO_ACCOUNTABILITY_TICKETS: AccountabilityTicket[] = TICKET_SPECS.map((spec) => {
  const issue = DEMO_CIVIC_ISSUES.find((i) => i.id === spec.issueId)!;
  return {
    id: spec.id,
    linkedIssueId: String(issue.id),
    linkedIssueTitle: issue.title,
    reporterId: issue.reporterId || 'demo-cit-01',
    reporterName: issue.reporterDisplayLabel.split(' (')[0],
    locality: issue.zoneName || 'Hazratganj',
    failureCategory: spec.failureCategory,
    description: spec.description,
    evidenceNotes: spec.evidenceNotes,
    evidenceUrl: DEMO_PLACEHOLDER_PHOTO,
    departmentName: issue.departmentName || 'Lucknow Municipal Corporation (LMC)',
    assignedOfficerId: String(issue.assignedWorkerId || 'demo-auth-01'),
    assignedOfficerName: issue.assignedWorkerName || 'Zonal Officer',
    status: spec.status,
    moderatorNotes: spec.status === 'ACTION_ORDERED' ? 'Supervisory inspection ordered within 24h [DEMO DATA].' : undefined,
    createdAt: hoursAgo(spec.hoursOld),
    isDemo: true,
  };
});

export const DEMO_AUTHORITY_ASSIGNMENTS: AuthorityAssignmentRecord[] = DEMO_CIVIC_ISSUES.slice(0, 15).map((issue, idx) => ({
  id: `asg-${issue.id}`,
  issueId: String(issue.id),
  departmentName: issue.departmentName || 'Lucknow Municipal Corporation (LMC)',
  officerId: DEMO_AUTHORITY_PROFILES[idx % DEMO_AUTHORITY_PROFILES.length].userId,
  officerName: DEMO_AUTHORITY_PROFILES[idx % DEMO_AUTHORITY_PROFILES.length].fullName,
  assignedBy: 'Er. Rajeshwar Dubey',
  slaDeadlineAt: issue.slaDeadlineAt || hoursFromNow(24),
  assignedAt: issue.createdAt,
  isOverdue: Boolean(issue.slaDeadlineAt && new Date(issue.slaDeadlineAt).getTime() < nowMs && issue.status !== 'RESOLVED' && issue.status !== 'REJECTED'),
  isDemo: true,
}));

export const DEMO_FIELD_INSPECTIONS: FieldInspectionRecord[] = [
  { id: 'insp-1', issueId: '9001', issueTitle: DEMO_CIVIC_ISSUES[0].title, locality: 'Hazratganj', workerId: 'demo-fw-01', workerName: 'Suresh Yadav (Zone 1)', inspectionStatus: 'COMPLETED', findings: 'Cold-mix laid, roller compacted, traffic cone cleared. [DEMO DATA]', repairProgressPct: 100, beforePhotoUrl: DEMO_PLACEHOLDER_PHOTO, afterPhotoUrl: DEMO_PLACEHOLDER_PHOTO, inspectedAt: hoursAgo(64), isDemo: true },
  { id: 'insp-2', issueId: '9002', issueTitle: DEMO_CIVIC_ISSUES[1].title, locality: 'Gomti Nagar', workerId: 'demo-fw-06', workerName: 'Pankaj Kashyap (Drainage)', inspectionStatus: 'COMPLETED', findings: '320 kg silt extracted; stormwater flow verified. [DEMO DATA]', repairProgressPct: 100, beforePhotoUrl: DEMO_PLACEHOLDER_PHOTO, afterPhotoUrl: DEMO_PLACEHOLDER_PHOTO, inspectedAt: hoursAgo(58), isDemo: true },
  { id: 'insp-3', issueId: '9013', issueTitle: DEMO_CIVIC_ISSUES[12].title, locality: 'Charbagh', workerId: 'demo-fw-05', workerName: 'Santosh Rawat (Charbagh)', inspectionStatus: 'IN_PROGRESS', findings: 'Base course excavated; waiting on hot-mix tanker delivery (OVERDUE SLA). [DEMO DATA]', repairProgressPct: 45, beforePhotoUrl: DEMO_PLACEHOLDER_PHOTO, inspectedAt: hoursAgo(12), isDemo: true },
  { id: 'insp-4', issueId: '9011', issueTitle: DEMO_CIVIC_ISSUES[10].title, locality: 'Hazratganj', workerId: 'demo-fw-01', workerName: 'Suresh Yadav (Zone 1)', inspectionStatus: 'SCHEDULED', findings: 'Assigned to Zonal Patch Squad; on-site arrival pending. [DEMO DATA]', repairProgressPct: 10, inspectedAt: hoursAgo(40), isDemo: true },
  { id: 'insp-5', issueId: '9023', issueTitle: DEMO_CIVIC_ISSUES[22].title, locality: 'Chowk', workerId: 'demo-fw-08', workerName: 'Naresh Chauhan (Chowk Old City)', inspectionStatus: 'IN_PROGRESS', findings: 'Horticulture chainsaw team clearing leaning limb near overhead wire. [DEMO DATA]', repairProgressPct: 60, beforePhotoUrl: DEMO_PLACEHOLDER_PHOTO, inspectedAt: hoursAgo(4), isDemo: true },
];

export const DEMO_SCORE_HISTORY: CivicScoreHistoryEntry[] = [
  { id: 'csh-1', userId: 'demo-cit-01', userName: 'Aarav Mishra', issueId: '9001', issueTitle: DEMO_CIVIC_ISSUES[0].title, delta: 5, scoreAfter: 92, eventType: 'VERIFIED_COMPLAINT', reason: 'Hazratganj Metro Gate pothole verified and resolved cleanly (+5).', humanConfirmed: true, appealStatus: 'NONE', createdAt: hoursAgo(62), isDemo: true },
  { id: 'csh-2', userId: 'demo-cit-02', userName: 'Priya Tiwari', issueId: '9002', issueTitle: DEMO_CIVIC_ISSUES[1].title, delta: 5, scoreAfter: 86, eventType: 'VERIFIED_COMPLAINT', reason: 'Lohia Path drainage block verified (+5).', humanConfirmed: true, appealStatus: 'NONE', createdAt: hoursAgo(55), isDemo: true },
  { id: 'csh-3', userId: 'demo-cit-04', userName: 'Ananya Verma', issueId: '9004', issueTitle: DEMO_CIVIC_ISSUES[3].title, delta: 2, scoreAfter: 74, eventType: 'INDEPENDENT_CONFIRMATION', reason: 'Confirmed open manhole repair quality in Indira Nagar (+2).', humanConfirmed: true, appealStatus: 'NONE', createdAt: hoursAgo(45), isDemo: true },
  { id: 'csh-4', userId: 'demo-cit-11', userName: 'Deepak Saxena', issueId: '9026', issueTitle: DEMO_CIVIC_ISSUES[25].title, delta: -10, scoreAfter: 42, eventType: 'CONFIRMED_FALSE_COMPLAINT', reason: 'Human moderator confirmed mismatched non-Lucknow image submitted (-10). Citizen appeal submitted.', humanConfirmed: true, reviewedBy: 'Er. Rajeshwar Dubey', appealStatus: 'PENDING_APPEAL', appealNotes: 'Submitted wrong image from gallery by mistake; original road crack still exists at Sikandarbagh.', createdAt: hoursAgo(12), isDemo: true },
  { id: 'csh-5', userId: 'demo-cit-14', userName: 'Ramesh Kumar (Spam Review)', issueId: '9029', issueTitle: DEMO_CIVIC_ISSUES[28].title, delta: -15, scoreAfter: 15, eventType: 'CONFIRMED_INTENTIONAL_SPAM', reason: 'Repeated stock-photo submissions confirmed after manual moderator review (-15). Temporary 7-day restriction applied.', humanConfirmed: true, reviewedBy: 'Er. Rajeshwar Dubey', appealStatus: 'NONE', createdAt: hoursAgo(6), isDemo: true },
];

// 5 Environmental Hazard Predictions
export const DEMO_ENVIRONMENTAL_ALERTS: EnvironmentalAlertRecord[] = [
  { id: 'env-1', locality: 'Charbagh', roadName: 'Station Road Underpass', hazardType: 'WATERLOGGING_PREDICTION', riskLevel: 'HIGH', advisoryMessage: 'Predicted waterlogging risk (estimated 18 mm/hr peak rain) in low-lying Charbagh corridor.', source: 'DEMO DATA', weatherSnapshot: '18 mm/hr forecast, 89% prob', latitude: 26.8316, longitude: 80.9218, predictedAt: hoursAgo(1), isDemo: true },
  { id: 'env-2', locality: 'Gomti Nagar', roadName: 'Patrakarpuram Crossing', hazardType: 'WATERLOGGING_PREDICTION', riskLevel: 'HIGH', advisoryMessage: 'Predicted waterlogging risk near drainage bottleneck combined with open complaint #9012.', source: 'DEMO DATA', weatherSnapshot: '16.5 mm/hr, 32 mm 3h acc.', latitude: 26.8548, longitude: 80.9964, predictedAt: hoursAgo(1), isDemo: true },
  { id: 'env-3', locality: 'Hazratganj', roadName: 'Mahatma Gandhi Marg Avenue', hazardType: 'WIND_TREE_FALL_RISK', riskLevel: 'MODERATE', advisoryMessage: 'Strong wind conditions (54 km/h gusts) may increase the risk of falling branches or vulnerable trees.', source: 'DEMO DATA', weatherSnapshot: '54 km/h gusts, soil moisture 0.34', latitude: 26.8467, longitude: 80.9462, predictedAt: hoursAgo(1), isDemo: true },
  { id: 'env-4', locality: 'Alambagh', roadName: 'Kanpur Road Flyover Stretch', hazardType: 'COMBINED_ROAD_HAZARD', riskLevel: 'HIGH', advisoryMessage: 'Combined rainfall + pothole & open manhole reports raise estimated road risk.', source: 'DEMO DATA', weatherSnapshot: '58 km/h gusts, 14 mm/hr rain', latitude: 26.8142, longitude: 80.9016, predictedAt: hoursAgo(2), isDemo: true },
  { id: 'env-5', locality: 'Indira Nagar', roadName: 'Faizabad Road Munshipulia', hazardType: 'WIND_TREE_FALL_RISK', riskLevel: 'LOW', advisoryMessage: 'Moderate breeze with unlit flyover stretch; exercise night caution.', source: 'DEMO DATA', weatherSnapshot: '36 km/h gusts, clear visibility', latitude: 26.8794, longitude: 80.9935, predictedAt: hoursAgo(2), isDemo: true },
];
