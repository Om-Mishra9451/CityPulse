package in.citypulse.service;

import in.citypulse.domain.entity.*;
import in.citypulse.domain.enums.*;
import in.citypulse.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Component
public class DemoDataSeeder implements CommandLineRunner {
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CityZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final CivicIssueRepository issueRepository;
    private final IssueAssignmentRepository assignmentRepository;
    private final IssueStatusHistoryRepository historyRepository;
    private final NotificationRepository notificationRepository;
    private final HospitalRepository hospitalRepository;
    private final PotholeRepository potholeRepository;
    private final PriorityEngineService priorityEngineService;
    private final PasswordEncoder passwordEncoder;

    public DemoDataSeeder(
        RoleRepository roleRepository,
        DepartmentRepository departmentRepository,
        CityZoneRepository zoneRepository,
        UserRepository userRepository,
        CivicIssueRepository issueRepository,
        IssueAssignmentRepository assignmentRepository,
        IssueStatusHistoryRepository historyRepository,
        NotificationRepository notificationRepository,
        HospitalRepository hospitalRepository,
        PotholeRepository potholeRepository,
        PriorityEngineService priorityEngineService,
        PasswordEncoder passwordEncoder
    ) {
        this.roleRepository = roleRepository;
        this.departmentRepository = departmentRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.issueRepository = issueRepository;
        this.assignmentRepository = assignmentRepository;
        this.historyRepository = historyRepository;
        this.notificationRepository = notificationRepository;
        this.hospitalRepository = hospitalRepository;
        this.potholeRepository = potholeRepository;
        this.priorityEngineService = priorityEngineService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        RoleEntity citizenRole = ensureRole(RoleName.CITIZEN, "Resident reporting and verifying road and civic issues");
        RoleEntity authRole = ensureRole(RoleName.MUNICIPAL_AUTHORITY, "Municipal & PWD officer triaging and assigning road issues");
        RoleEntity workerRole = ensureRole(RoleName.FIELD_WORKER, "Road engineering crew executing assigned repairs");
        RoleEntity adminRole = ensureRole(RoleName.SUPER_ADMIN, "Platform administrator overseeing users, zones, and audit logs");

        DepartmentEntity roads = ensureDept("LMC-ROADS", "Lucknow Municipal Corporation — Road Engineering Wing", "LKO", "roads.lmc@citypulse.demo", 36);
        DepartmentEntity pwd = ensureDept("UPPWD-LKO", "UP Public Works Department (PWD Lucknow Division)", "LKO", "pwd.lucknow@citypulse.demo", 48);
        DepartmentEntity traffic = ensureDept("LKO-TRAFFIC", "Lucknow Traffic & Road Safety Directorate", "LKO", "traffic.lko@citypulse.demo", 12);
        DepartmentEntity drainage = ensureDept("LMC-DRAINAGE", "Stormwater & Waterlogging Rapid Cell (LMC)", "LKO", "drainage.lmc@citypulse.demo", 24);
        DepartmentEntity lighting = ensureDept("LMC-LIGHTING", "Lucknow Streetlight & Highway Illumination", "LKO", "lighting.lmc@citypulse.demo", 24);
        DepartmentEntity construction = ensureDept("UPSBC-CONST", "UP State Bridge & Road Construction Oversight", "LKO", "upsbc.lko@citypulse.demo", 72);

        CityZoneEntity z1 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z1", "Hazratganj & Vidhan Sabha Marg", 26.8489, 80.9425, 210000);
        CityZoneEntity z2 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z2", "Gomti Nagar & Shaheed Path", 26.8548, 81.0012, 340000);
        CityZoneEntity z3 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z3", "Alambagh & Kanpur Road", 26.8130, 80.8965, 290000);
        CityZoneEntity z4 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z4", "Indira Nagar & Faizabad Road", 26.8825, 80.9960, 275000);
        CityZoneEntity z5 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z5", "Charbagh & Station Road", 26.8322, 80.9195, 315000);
        CityZoneEntity z6 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z6", "Aliganj & Sitapur Road", 26.8972, 80.9415, 245000);
        CityZoneEntity z7 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z7", "Chinhat & Ayodhya Road", 26.8810, 81.0550, 195000);
        CityZoneEntity z8 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z8", "Jankipuram & Kursi Road", 26.9235, 80.9520, 225000);
        CityZoneEntity z9 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z9", "Aminabad & Kaiserbagh", 26.8442, 80.9255, 265000);
        CityZoneEntity z10 = ensureZone("Lucknow", "Uttar Pradesh", "LKO-Z10", "Mahanagar & Nishatganj", 26.8768, 80.9570, 210000);

        seedHospitals();
        seedPotholes();

        UserEntity citizen = ensureUser("Aarav Verma (Lucknow Citizen)", "citizen@citypulse.demo", citizenRole, null, z2);
        UserEntity authority = ensureUser("Meera Tripathi (LMC Nodal Officer)", "authority@citypulse.demo", authRole, roads, z1);
        UserEntity worker1 = ensureUser("Rajesh Tiwari (Road Repair Crew)", "worker@citypulse.demo", workerRole, roads, z2);
        UserEntity worker2 = ensureUser("Vikram Yadav (PWD & Traffic Crew)", "worker.pwd@citypulse.demo", workerRole, pwd, z3);
        ensureUser("Ananya Mishra (Super Admin)", "admin@citypulse.demo", adminRole, null, null);

        if (issueRepository.count() > 0) return;

        seedIssue("LKO-DEMO-1001", "Deep crater pothole near Polytechnic Chauraha flyover ramp",
            "Severe asphalt crater on the Faizabad Road descent causing sudden braking and two-wheeler skids.",
            IssueCategory.POTHOLE, SeverityLevel.CRITICAL, IssueStatus.IN_PROGRESS,
            26.8742, 80.9978, "Polytechnic Chauraha, Indira Nagar, Lucknow",
            z4, roads, citizen, authority, worker1, 820, 22, 28);

        seedIssue("LKO-DEMO-1002", "Multi-vehicle collision risk & guardrail breach on Shaheed Path",
            "Damaged median guardrail and blind merge zone near Lohia Hospital turn-off on Shaheed Path.",
            IssueCategory.ROAD_ACCIDENT, SeverityLevel.CRITICAL, IssueStatus.ASSIGNED,
            26.8618, 81.0032, "Shaheed Path near Lohia Institute, Gomti Nagar, Lucknow",
            z2, traffic, citizen, authority, worker2, 1400, 27, 14);

        seedIssue("LKO-DEMO-1003", "Severe carriageway waterlogging near Charbagh Station Gate 2",
            "Blocked stormwater culvert submerging two lanes along Station Road after evening showers.",
            IssueCategory.WATERLOGGING, SeverityLevel.HIGH, IssueStatus.VERIFIED,
            26.8315, 80.9198, "Station Road, Charbagh, Lucknow",
            z5, drainage, citizen, authority, null, 950, 16, 36);

        seedIssue("LKO-DEMO-1004", "Unmarked road excavation & barrier gap at Awadh Crossing underpass",
            "Construction debris spilling onto active Kanpur Road service lane without night reflectors.",
            IssueCategory.ROAD_CONSTRUCTION, SeverityLevel.HIGH, IssueStatus.UNDER_REVIEW,
            26.8038, 80.8902, "Awadh Crossing, Kanpur Road, Alambagh, Lucknow",
            z3, construction, citizen, authority, null, 680, 12, 48);

        seedIssue("LKO-DEMO-1005", "Dark corridor: 8 LED streetlights out along Sitapur Road",
            "Unlit 400m stretch near Engineering College Crossing creating pedestrian and cyclist hazard.",
            IssueCategory.STREETLIGHT, SeverityLevel.HIGH, IssueStatus.RESOLVED,
            26.9112, 80.9440, "Sitapur Road, Aliganj, Lucknow",
            z6, lighting, citizen, authority, worker1, 540, 14, 160);

        seedIssue("LKO-DEMO-1006", "Eroded road shoulder & cracked surface on Vidhan Sabha Marg",
            "Broken bituminous edge near Hazratganj Metro Exit 3 slowing peak-hour office traffic.",
            IssueCategory.ROAD_DAMAGE, SeverityLevel.HIGH, IssueStatus.CITIZEN_VERIFICATION,
            26.8485, 80.9420, "Vidhan Sabha Marg, Hazratganj, Lucknow",
            z1, pwd, citizen, authority, worker2, 760, 18, 95);

        seedIssue("LKO-DEMO-1007", "Chronic signal bottleneck at Tedhi Pulia intersection",
            "Desynchronized traffic signal and encroached left-turn lane causing 25-minute peak delays.",
            IssueCategory.TRAFFIC_PROBLEM, SeverityLevel.MEDIUM, IssueStatus.REPORTED,
            26.8954, 80.9552, "Tedhi Pulia Crossing, Vikas Nagar / Aliganj, Lucknow",
            z6, null, citizen, authority, null, 1100, 19, 180);

        seedIssue("LKO-DEMO-1008", "Highway accident blackspot signage missing on Raebareli Road",
            "Faded rumble strips and missing chevron signs ahead of SGPGI curve.",
            IssueCategory.ROAD_ACCIDENT, SeverityLevel.HIGH, IssueStatus.RESOLVED,
            26.7520, 80.9375, "Raebareli Road near SGPGI, Lucknow",
            z3, traffic, citizen, authority, worker2, 620, 15, 720);

        seedIssue("LKO-DEMO-1009", "Resurfaced pothole cluster near Janeshwar Mishra Park Gate 4",
            "Cold-mix repair completed and compacted across Gomti Nagar Extension carriageway.",
            IssueCategory.POTHOLE, SeverityLevel.MEDIUM, IssueStatus.RESOLVED,
            26.8415, 80.9922, "Gomti Nagar Extension, Lucknow",
            z2, roads, citizen, authority, worker1, 310, 9, 1440);

        seedIssue("LKO-DEMO-1010", "Duplicate construction dust complaint already merged under LKO-DEMO-1004",
            "Reported minor dust near Alambagh barrier; closed as duplicate of active UPSBC ticket.",
            IssueCategory.OTHER, SeverityLevel.LOW, IssueStatus.REJECTED,
            26.8142, 80.8990, "Alambagh Bus Stand Road, Lucknow",
            z3, construction, citizen, authority, null, 90, 2, 420);

        seedIssue("LKO-DEMO-1011", "Uncovered storm manhole in busy Aminabad market lane",
            "Broken cast-iron manhole cover exposing 6ft shaft near Aminabad Ghanta Ghar intersection.",
            IssueCategory.OPEN_MANHOLE, SeverityLevel.CRITICAL, IssueStatus.VERIFIED,
            26.8448, 80.9262, "Aminabad Market Road, Lucknow",
            z9, drainage, citizen, authority, null, 720, 21, 18);

        seedIssue("LKO-DEMO-1012", "Fallen neem tree blocking two lanes in Mahanagar",
            "Uprooted tree after wind gust obstructing Gol Market – Nishatganj morning traffic.",
            IssueCategory.FALLEN_TREE, SeverityLevel.HIGH, IssueStatus.IN_PROGRESS,
            26.8762, 80.9565, "Gol Market Road, Mahanagar, Lucknow",
            z10, roads, citizen, authority, worker1, 510, 13, 9);

        seedIssue("LKO-DEMO-1013", "All-way traffic signal failure at Chinhat Tiraha",
            "Non-functional signal lights causing heavy truck-two-wheeler conflict at Ayodhya Road merge.",
            IssueCategory.TRAFFIC_SIGNAL_FAILURE, SeverityLevel.CRITICAL, IssueStatus.ASSIGNED,
            26.8810, 81.0550, "Chinhat Tiraha, Ayodhya Road, Lucknow",
            z7, traffic, citizen, authority, worker2, 1150, 25, 11);

        seedIssue("LKO-DEMO-1014", "High-speed intersection collision hazard at Jankipuram Kursi Rd",
            "Repeated night-time two-wheeler crashes due to missing speed table and faded zebra crossing.",
            IssueCategory.ROAD_ACCIDENT, SeverityLevel.HIGH, IssueStatus.VERIFIED,
            26.9230, 80.9524, "Engineering College – Jankipuram Kursi Rd, Lucknow",
            z8, traffic, citizen, authority, null, 690, 17, 52);
    }

    private void seedHospitals() {
        if (hospitalRepository.count() > 0) return;
        saveHospital("KGMU Trauma Centre", "Chowk / Charbagh", "Shah Mina Rd, Chowk, Lucknow, UP 226003", "0522-2258880", "Level 1 Govt Trauma Centre", 26.8692, 80.9162);
        saveHospital("Dr. Ram Manohar Lohia Institute (RMLIMS)", "Gomti Nagar", "Vibhuti Khand, Gomti Nagar, Lucknow, UP 226010", "0522-6692000", "Govt Super-Speciality & Emergency", 26.8632, 81.0040);
        saveHospital("Shyama Prasad Mukherjee (Civil) Hospital", "Hazratganj", "Park Rd, Hazratganj, Lucknow, UP 226001", "0522-2239007", "District Emergency Hospital", 26.8442, 80.9408);
        saveHospital("Balrampur Hospital", "Aminabad / Golaganj", "Kaiserbagh, Lucknow, UP 226018", "0522-2624040", "Govt Multi-Speciality Emergency", 26.8548, 80.9195);
        saveHospital("SGPGI Emergency & Trauma", "Raebareli Road", "Raebareli Rd, Haibat Mau Mawaiya, Lucknow, UP 226014", "0522-2668700", "Tertiary Referral Trauma Care", 26.7453, 80.9355);
        saveHospital("Lok Bandhu Raj Narayan Combined Hospital", "Alambagh", "Sector B, LDA Colony, Kanpur Rd, Lucknow, UP 226012", "0522-2439800", "Govt Combined Emergency", 26.7924, 80.8926);
        saveHospital("Medanta Hospital Lucknow", "Gomti Nagar / Shaheed Path", "Sector A, Pocket 1, Sushant Golf City, Shaheed Path, Lucknow, UP 226030", "0522-4505050", "24x7 Critical Trauma & ICU", 26.7862, 80.9964);
        saveHospital("Sahara Hospital (Max) Lucknow", "Gomti Nagar", "Viraj Khand, Gomti Nagar, Lucknow, UP 226010", "0522-6780001", "24x7 Emergency & Neurosurgery", 26.8498, 81.0226);
        saveHospital("Apollomedics Super Speciality Hospital", "Alambagh", "KBC-31, Kanpur Rd, Sector B, Bargawan, Alambagh, Lucknow, UP 226012", "0522-6788888", "24x7 Emergency & Cardiac Trauma", 26.7988, 80.8904);
        saveHospital("Vivekananda Polyclinic & Institute", "Mahanagar / Aliganj", "Vivekananda Puri, Nirala Nagar, Lucknow, UP 226007", "0522-2321277", "24x7 Casualty & Orthopaedic Care", 26.8754, 80.9464);
    }

    private void saveHospital(String name, String locality, String addr, String phone, String trauma, double lat, double lng) {
        HospitalEntity h = new HospitalEntity();
        h.setName(name);
        h.setLocality(locality);
        h.setAddress(addr);
        h.setPhoneNumber(phone);
        h.setTraumaLevel(trauma);
        h.setLatitude(lat);
        h.setLongitude(lng);
        h.setIs24x7(true);
        hospitalRepository.save(h);
    }

    private RoleEntity ensureRole(RoleName name, String desc) {
        return roleRepository.findByName(name).orElseGet(() -> {
            RoleEntity r = new RoleEntity();
            r.setName(name);
            r.setDescription(desc);
            return roleRepository.save(r);
        });
    }

    private DepartmentEntity ensureDept(String code, String name, String cityCode, String email, int sla) {
        return departmentRepository.findByCode(code).orElseGet(() -> {
            DepartmentEntity d = new DepartmentEntity();
            d.setCode(code);
            d.setName(name);
            d.setCityCode(cityCode);
            d.setContactEmail(email);
            d.setSlaHours(sla);
            return departmentRepository.save(d);
        });
    }

    private CityZoneEntity ensureZone(String city, String state, String code, String name, double lat, double lng, int pop) {
        return zoneRepository.findByZoneCode(code).orElseGet(() -> {
            CityZoneEntity z = new CityZoneEntity();
            z.setCityName(city);
            z.setStateName(state);
            z.setZoneCode(code);
            z.setName(name);
            z.setCenterLat(lat);
            z.setCenterLng(lng);
            z.setPopulationEstimate(pop);
            return zoneRepository.save(z);
        });
    }

    private UserEntity ensureUser(String name, String email, RoleEntity role, DepartmentEntity dept, CityZoneEntity zone) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setFullName(name);
            u.setEmail(email);
            u.setPasswordHash(passwordEncoder.encode("CityPulse@2026"));
            u.setRole(role);
            u.setDepartment(dept);
            u.setZone(zone);
            u.setEmailVerified(true);
            return userRepository.save(u);
        });
    }

    private void seedIssue(
        String code, String title, String desc,
        IssueCategory cat, SeverityLevel sev, IssueStatus status,
        double lat, double lng, String addr,
        CityZoneEntity zone, DepartmentEntity dept,
        UserEntity reporter, UserEntity authority, UserEntity worker,
        int affected, int supports, int hoursAgo
    ) {
        Instant created = Instant.now().minus(hoursAgo, ChronoUnit.HOURS);
        CivicIssueEntity issue = new CivicIssueEntity();
        issue.setTrackingCode(code);
        issue.setTitle(title);
        issue.setDescription(desc);
        issue.setCategory(cat);
        issue.setAiSuggestedCategory(cat);
        issue.setSeverity(sev);
        issue.setStatus(status);
        issue.setLatitude(lat);
        issue.setLongitude(lng);
        issue.setAddressText(addr);
        issue.setZone(zone);
        issue.setDepartment(dept);
        issue.setReporter(reporter);
        issue.setCitizensAffectedEstimate(affected);
        issue.setSupportCount(supports);
        issue.setIsDemoData(true);
        issue.setCreatedAt(created);
        issue.setUpdatedAt(created.plus(2, ChronoUnit.HOURS));
        if (status == IssueStatus.RESOLVED) {
            issue.setResolvedAt(created.plus(22, ChronoUnit.HOURS));
        }
        if (status == IssueStatus.REOPENED) {
            issue.setReopenCount(1);
        }
        priorityEngineService.applyPriority(issue);
        CivicIssueEntity saved = issueRepository.save(issue);

        IssueStatusHistoryEntity h1 = new IssueStatusHistoryEntity();
        h1.setIssue(saved);
        h1.setChangedBy(reporter);
        h1.setToStatus(IssueStatus.REPORTED);
        h1.setRemarks("Demonstration Lucknow pilot road report created.");
        historyRepository.save(h1);

        if (status != IssueStatus.REPORTED) {
            IssueStatusHistoryEntity h2 = new IssueStatusHistoryEntity();
            h2.setIssue(saved);
            h2.setChangedBy(authority);
            h2.setFromStatus(IssueStatus.REPORTED);
            h2.setToStatus(status);
            h2.setRemarks("Demonstration lifecycle progression for Lucknow monitoring.");
            historyRepository.save(h2);
        }

        if (dept != null && worker != null && status != IssueStatus.RESOLVED && status != IssueStatus.REJECTED) {
            IssueAssignmentEntity assign = new IssueAssignmentEntity();
            assign.setIssue(saved);
            assign.setDepartment(dept);
            assign.setAssignedBy(authority);
            assign.setFieldWorker(worker);
            assign.setStatus("ACTIVE");
            assign.setNotes("Pilot demonstration assignment");
            assignmentRepository.save(assign);
        }

        if (status == IssueStatus.CITIZEN_VERIFICATION) {
            NotificationEntity n = new NotificationEntity();
            n.setUser(reporter);
            n.setIssue(saved);
            n.setType(NotificationType.VERIFICATION_REQUESTED);
            n.setTitle("Verify Road Repair: " + code);
            n.setMessage("PWD crew submitted completion proof for \"" + title + "\". Please verify.");
            notificationRepository.save(n);
        }
    }

    private void seedPotholes() {
        if (potholeRepository.count() > 0) return;

        saveDemoPothole("Deep carriageway crater before Polytechnic rotary", "Faizabad Road (Polytechnic Chauraha)", "Gomti Nagar",
            26.8668, 80.9992, "HIGH", "In Progress",
            "DEMO DATA: Multi-lane surface depression near bus bay causing sudden braking for two-wheelers.", 6);
        saveDemoPothole("Asphalt settlement beside Cinepolis service lane", "Lohia Path Service Road", "Gomti Nagar",
            26.8505, 81.0085, "MEDIUM", "Verified",
            "DEMO DATA: Water-accumulating depression along outer shoulder outside Cinepolis mall.", 14);
        saveDemoPothole("Edge breakup near Vidhan Sabha Marg median", "Vidhan Sabha Marg", "Hazratganj",
            26.8424, 80.9388, "HIGH", "Pending",
            "DEMO DATA: Sharp-edged pothole cluster in westbound lane near Sachivalaya approach.", 9);
        saveDemoPothole("Utility cut depression at Sikandar Bagh crossing", "Ashok Marg (Sikandar Bagh Chauraha)", "Hazratganj",
            26.8540, 80.9532, "LOW", "Resolved",
            "DEMO DATA: Cold-mix patch completed after cable duct trench settlement.", 72);
        saveDemoPothole("Broken top layer on Kapoorthala market turn", "Kapoorthala Road", "Aliganj",
            26.8832, 80.9428, "MEDIUM", "Pending",
            "DEMO DATA: Wheel-rutting and loose aggregate near central rotary entrance.", 20);
        saveDemoPothole("Approaching joint pothole at Purania Flyover ramp", "Sitapur Road (Purania Crossing)", "Aliganj",
            26.8935, 80.9344, "HIGH", "Verified",
            "DEMO DATA: Exposed reinforcement edge at expansion joint creating severe jolt for scooters.", 18);
        saveDemoPothole("Submerged pothole outside Charbagh Gate 2", "Station Road", "Charbagh",
            26.8318, 80.9206, "HIGH", "In Progress",
            "DEMO DATA: Standing drainage water hides 14 cm deep cavity in auto-rickshaw lane.", 11);
        saveDemoPothole("Service lane raveling near KK Hospital crossing", "Vidhan Sabha – Charbagh Link Rd", "Charbagh",
            26.8364, 80.9265, "LOW", "Resolved",
            "DEMO DATA: Resurfaced 4m bituminous patch inspected after monsoon rundown.", 96);
        saveDemoPothole("Large crater near Munshi Pulia metro pillar 19", "Ring Road (Munshi Pulia)", "Indira Nagar",
            26.8858, 80.9964, "HIGH", "Pending",
            "DEMO DATA: Heavy bus braking zone with deep asphalt failure impacting night traffic.", 5);
        saveDemoPothole("Uneven manhole collar & shoulder rut", "Faizabad Road (Bhootnath Crossing)", "Indira Nagar",
            26.8768, 80.9798, "MEDIUM", "Verified",
            "DEMO DATA: Recessed inspection cover creating sudden vertical drop near left curb.", 28);
        saveDemoPothole("Heavy truck rutting on Awadh underpass exit", "Kanpur Road (Awadh Crossing)", "Alambagh",
            26.8035, 80.8906, "HIGH", "In Progress",
            "DEMO DATA: Deep longitudinal depression formed under overloaded freight movement.", 15);
        saveDemoPothole("Cracked bituminous strip opposite Phoenix Mall", "Kanpur Road Service Lane", "Alambagh",
            26.7980, 80.8884, "LOW", "Pending",
            "DEMO DATA: Shallow surface flaking affecting cyclist and e-rickshaw lane.", 34);
        saveDemoPothole("Cavity cluster near Kamta Tiraha bus stand", "Ayodhya Road (Kamta Crossing)", "Chinhat",
            26.8758, 81.0282, "HIGH", "Pending",
            "DEMO DATA: High-speed merge stretch with multiple interconnected potholes.", 4);
        saveDemoPothole("Bitumen stripping at Matiyari junction turn", "Dewa Road – Ayodhya Rd Junction", "Chinhat",
            26.8808, 81.0456, "MEDIUM", "Resolved",
            "DEMO DATA: Sealed with hot-mix asphalt during weekend maintenance block.", 110);
        saveDemoPothole("Shoulder erosion near Engineering College crossing", "Kursi Road", "Jankipuram",
            26.9218, 80.9522, "MEDIUM", "Pending",
            "DEMO DATA: Unpaved road shoulder drop-off along southbound carriageway.", 22);
        saveDemoPothole("Cobblestone & tarmac break near Jhulelal Park lane", "Kaiserbagh – Aminabad Park Road", "Aminabad",
            26.8476, 80.9242, "MEDIUM", "In Progress",
            "DEMO DATA: Dense bazaar bottleneck with sunken utility trench across narrow lane.", 16);
        saveDemoPothole("Shallow pothole cluster around Gole Market rotary", "Mahanagar Main Road", "Mahanagar",
            26.8732, 80.9574, "LOW", "Resolved",
            "DEMO DATA: Preventive resurfacing completed around southern rotary exit.", 84);
        saveDemoPothole("Bridge approach deck spalling toward IT Crossing", "Nishatganj Bridge Approach", "Mahanagar",
            26.8662, 80.9548, "MEDIUM", "Verified",
            "DEMO DATA: Worn surface concrete exposing aggregate at bridge ramp peak.", 26);
    }

    private void saveDemoPothole(
        String title,
        String roadName,
        String locality,
        double lat,
        double lng,
        String severity,
        String status,
        String description,
        int hoursAgo
    ) {
        PotholeEntity p = new PotholeEntity();
        p.setTitle(title);
        p.setRoadName(roadName);
        p.setLocality(locality);
        p.setDistrict("Lucknow");
        p.setLatitude(lat);
        p.setLongitude(lng);
        p.setSeverity(severity);
        p.setStatus(status);
        p.setDescription(description);
        p.setImageUrl(null);
        p.setReportedAt(Instant.now().minus(hoursAgo, ChronoUnit.HOURS));
        p.setIsDemo(true);
        potholeRepository.save(p);
    }
}
