package com.startupbridge.controller;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminAccountsController {

    private final UserService userService;
    private final UserRepository userRepo;
    private final StartupRepository startupRepo;
    private final InvestmentRequestRepository requestRepo;
    private final ConversationRepository conversationRepo;
    private final MessageRepository messageRepo;
    private final AuditLogRepository auditRepo;

    public AdminAccountsController(
            UserService userService,
            UserRepository userRepo,
            StartupRepository startupRepo,
            InvestmentRequestRepository requestRepo,
            ConversationRepository conversationRepo,
            MessageRepository messageRepo,
            AuditLogRepository auditRepo
    ) {
        this.userService = userService;
        this.userRepo = userRepo;
        this.startupRepo = startupRepo;
        this.requestRepo = requestRepo;
        this.conversationRepo = conversationRepo;
        this.messageRepo = messageRepo;
        this.auditRepo = auditRepo;
    }

    private User me(HttpServletRequest r) {
        if (r.getUserPrincipal() == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Admin authentication required");
        }
        User u = userService.byPrincipal(r.getUserPrincipal().getName());
        if (u.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Administrator privileges required");
        }
        return u;
    }

    /**
     * 13. DASHBOARD COUNTS
     * Returns real database counts for Accounts overview.
     */
    @GetMapping("/accounts/summary")
    public Map<String, Object> getAccountsSummary(HttpServletRequest r) {
        me(r);
        long entrepreneurs = userRepo.countByRole(Role.ENTREPRENEUR);
        long investors = userRepo.countByRole(Role.INVESTOR);
        long totalAccounts = entrepreneurs + investors;

        // Connected accounts: distinct users participating in requests or conversations
        List<InvestmentRequest> allReqs = requestRepo.findAllSafe();
        Set<Long> connectedUserIds = new HashSet<>();
        for (InvestmentRequest req : allReqs) {
            if (req.getInvestor() != null && req.getInvestor().getId() != null) {
                connectedUserIds.add(req.getInvestor().getId());
            }
            if (req.getStartup() != null && req.getStartup().getFounder() != null && req.getStartup().getFounder().getId() != null) {
                connectedUserIds.add(req.getStartup().getFounder().getId());
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalAccounts", totalAccounts);
        res.put("totalEntrepreneurs", entrepreneurs);
        res.put("totalInvestors", investors);
        res.put("activeAccounts", totalAccounts); // All registered non-admin users in DB
        res.put("connectedAccounts", connectedUserIds.size());
        return res;
    }

    /**
     * 2. ENTREPRENEURS SECTION
     * List all registered entrepreneur accounts with search, filter, sort, pagination.
     */
    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.jdbc.core.JdbcTemplate db;

    @GetMapping("/accounts/students")
    public Map<String,Object> students(HttpServletRequest r,
            @RequestParam(defaultValue="") String q,
            @RequestParam(defaultValue="ALL") String status) {
        me(r);
        var rows=db.queryForList("""
            select u.id,u.name,u.email,u.email_verified as emailVerified,u.mobile_number as mobile,
                   coalesce(u.account_status,'ACTIVE') as accountStatus,
                   p.college,p.department,p.academic,p.skills,p.interests,p.linkedin,p.github,
                   u.photo_url as studentPhoto,v.roll_no as rollNumber,v.outcome as idStatus,
                   (v.front_image is not null) as idFrontAvailable,(v.back_image is not null) as idBackAvailable,
                   ur.id as upgradeId,ur.status as upgradeStatus,ur.performance as upgradePerformance,
                   ur.ai_analysis as upgradeAnalysis,ur.decision_reason as upgradeReason
            from users u left join campus_profile p on p.uid=u.id left join student_identity v on v.uid=u.id
            left join (select r.* from campus_upgrade_request r join (select uid,max(id) id from campus_upgrade_request group by uid) latest on latest.id=r.id) ur on ur.uid=u.id
            where u.role='STUDENT' and coalesce(u.account_status,'ACTIVE')<>'DEACTIVATED' and not exists(select 1 from sb_departure d where d.uid=u.id and d.state='APPROVED') and (?='ALL' or coalesce(u.account_status,'ACTIVE')=?)
            and locate(lower(?),lower(concat_ws(' ',u.name,u.email,u.mobile_number,
                     p.college,p.department,p.academic,p.skills,p.interests,v.roll_no)))>0
            order by u.created_at desc,u.id desc
            """,status,status,q.strip());
        return Map.of("items",rows,"total",rows.size());
    }

    @GetMapping("/accounts/entrepreneurs")
    public Map<String, Object> getEntrepreneurs(
            HttpServletRequest r,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "15") int limit
    ) {
        me(r);
        List<User> founders = userRepo.findByRole(Role.ENTREPRENEUR);
        List<Startup> allStartups = startupRepo.findAllWithFounderOrderByCreatedAtDesc();

        // Index startups by founder id
        Map<Long, List<Startup>> startupsByFounder = new HashMap<>();
        for (Startup s : allStartups) {
            if (s.getFounder() != null && s.getFounder().getId() != null) {
                startupsByFounder.computeIfAbsent(s.getFounder().getId(), k -> new ArrayList<>()).add(s);
            }
        }

        // Index connected investors by founder id (aggregated in MySQL, no full request-table load)
        Map<Long, Set<Long>> connectedInvestorsByFounder = new HashMap<>();
        Map<Long, Long> activeConnectionsByFounder = new HashMap<>();
        for (Object[] acc : requestRepo.acceptedCountByFounder()) {
            activeConnectionsByFounder.put(((Number) acc[0]).longValue(), ((Number) acc[1]).longValue());
        }
        for (Object[] pr : requestRepo.connectedFounderInvestorPairs()) {
            connectedInvestorsByFounder.computeIfAbsent(((Number) pr[0]).longValue(), k -> new HashSet<>()).add(((Number) pr[1]).longValue());
        }

        String search = (q != null) ? q.trim().toLowerCase() : "";
        String indFilter = (industry != null && !industry.equalsIgnoreCase("ALL")) ? industry.trim().toLowerCase() : "";
        String stgFilter = (stage != null && !stage.equalsIgnoreCase("ALL")) ? stage.trim().toLowerCase() : "";
        String statFilter = (status != null && !status.equalsIgnoreCase("ALL")) ? status.trim().toLowerCase() : "";

        List<Map<String, Object>> list = new ArrayList<>();
        for (User u : founders) {
            List<Startup> uStartups = startupsByFounder.getOrDefault(u.getId(), Collections.emptyList());
            Startup primaryStartup = !uStartups.isEmpty() ? uStartups.get(0) : null;

            String startupName = primaryStartup != null ? Objects.toString(primaryStartup.getName(), "") : "";
            String startupInd = primaryStartup != null ? Objects.toString(primaryStartup.getIndustry(), "") : "";
            String startupStg = primaryStartup != null ? Objects.toString(primaryStartup.getFundingStage(), "") : "";
            String location = primaryStartup != null && primaryStartup.getLocation() != null && !primaryStartup.getLocation().isBlank()
                    ? primaryStartup.getLocation() : Objects.toString(u.getLocationPreferences(), "India");

            // Filter checks
            if (!search.isBlank()) {
                boolean matchName = u.getName() != null && u.getName().toLowerCase().contains(search);
                boolean matchEmail = u.getEmail() != null && u.getEmail().toLowerCase().contains(search);
                boolean matchMobile = u.getMobileNumber() != null && u.getMobileNumber().contains(search);
                boolean matchStartup = startupName.toLowerCase().contains(search);
                boolean matchInd = startupInd.toLowerCase().contains(search);
                boolean matchLoc = location.toLowerCase().contains(search);
                if (!matchName && !matchEmail && !matchMobile && !matchStartup && !matchInd && !matchLoc) continue;
            }

            if (!indFilter.isBlank() && !startupInd.toLowerCase().contains(indFilter)) {
                continue;
            }

            if (!stgFilter.isBlank() && !startupStg.toLowerCase().contains(stgFilter)) {
                continue;
            }

            String accountStatus = u.getAccountStatus() != null ? u.getAccountStatus() : "ACTIVE";
            String verStatus = u.getVerificationStatus() != null ? u.getVerificationStatus() : "UNVERIFIED";
            if (!statFilter.isBlank()) {
                if ("SUSPENDED".equalsIgnoreCase(statFilter)) {
                    if (!"SUSPENDED".equalsIgnoreCase(accountStatus)) continue;
                } else if ("VERIFIED".equalsIgnoreCase(statFilter)) {
                    if (!"VERIFIED".equalsIgnoreCase(verStatus)) continue;
                } else if ("PENDING".equalsIgnoreCase(statFilter) || "UNVERIFIED".equalsIgnoreCase(statFilter)) {
                    if ("VERIFIED".equalsIgnoreCase(verStatus)) continue;
                } else if (!accountStatus.equalsIgnoreCase(statFilter)) {
                    continue;
                }
            }

            int connectedCount = connectedInvestorsByFounder.getOrDefault(u.getId(), Collections.emptySet()).size();
            long activeCount = activeConnectionsByFounder.getOrDefault(u.getId(), 0L);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", u.getId());
            item.put("name", u.getName());
            item.put("email", u.getEmail());
            item.put("mobileNumber", u.getMobileNumber());
            item.put("photoUrl", u.getPhotoUrl());
            item.put("bio", Objects.toString(u.getBio(), ""));
            item.put("location", location);
            item.put("website", primaryStartup != null ? Objects.toString(primaryStartup.getWebsite(), "") : Objects.toString(u.getWebsite(), ""));
            item.put("linkedin", Objects.toString(u.getLinkedin(), ""));
            item.put("accountStatus", accountStatus);
            item.put("emailVerified",u.getEmailVerified());
            item.put("verificationStatus", verStatus);
            item.put("registrationDate", u.getCreatedAt() != null ? u.getCreatedAt().toString() : Instant.now().toString());
            item.put("hasStartup", primaryStartup != null);
            item.put("startupId", primaryStartup != null ? primaryStartup.getId() : null);
            item.put("startupName", !startupName.isBlank() ? startupName : "No Startup Registered");
            item.put("industry", !startupInd.isBlank() ? startupInd : "Technology");
            item.put("stage", !startupStg.isBlank() ? startupStg : "Early Stage");
            item.put("fundingRequired", primaryStartup != null && primaryStartup.getFundingRequired() != null ? primaryStartup.getFundingRequired() : 0L);
            item.put("fundingRaised", primaryStartup != null && primaryStartup.getPreviousFunding() != null ? primaryStartup.getPreviousFunding() : "₹0");
            item.put("foundedYear", primaryStartup != null && primaryStartup.getFoundedYear() != null ? primaryStartup.getFoundedYear() : null);
            item.put("connectedInvestorsCount", connectedCount);
            item.put("activeConnectionsCount", activeCount);
            list.add(item);
        }

        // Sorting
        if ("name".equalsIgnoreCase(sort)) {
            list.sort(Comparator.comparing(a -> String.valueOf(a.get("name")).toLowerCase()));
        } else if ("funding".equalsIgnoreCase(sort)) {
            list.sort((a, b) -> Long.compare((Long) b.get("fundingRequired"), (Long) a.get("fundingRequired")));
        } else if ("connections".equalsIgnoreCase(sort)) {
            list.sort((a, b) -> Integer.compare((Integer) b.get("connectedInvestorsCount"), (Integer) a.get("connectedInvestorsCount")));
        } else {
            // Newest default
            list.sort((a, b) -> String.valueOf(b.get("registrationDate")).compareTo(String.valueOf(a.get("registrationDate"))));
        }

        int total = list.size();
        int safePage = Math.max(1, page);
        int safeLimit = Math.max(1, limit);
        int fromIndex = Math.min((safePage - 1) * safeLimit, total);
        int toIndex = Math.min(fromIndex + safeLimit, total);
        List<Map<String, Object>> paginated = list.subList(fromIndex, toIndex);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", paginated);
        result.put("total", total);
        result.put("page", safePage);
        result.put("limit", safeLimit);
        result.put("totalPages", (int) Math.ceil((double) total / safeLimit));
        return result;
    }

    /**
     * 3. INVESTORS SECTION
     * List all registered investor accounts with search, filter, sort, pagination.
     */
    @GetMapping("/accounts/investors")
    public Map<String, Object> getInvestors(
            HttpServletRequest r,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String investorType,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "15") int limit
    ) {
        me(r);
        List<User> investors = userRepo.findByRole(Role.INVESTOR);

        // Index connections by investor id (aggregated in MySQL)
        Map<Long, Set<Long>> connectedEntsByInvestor = new HashMap<>();
        Map<Long, Long> activeConnectionsByInvestor = new HashMap<>();
        for (Object[] acc : requestRepo.acceptedCountByInvestor()) {
            activeConnectionsByInvestor.put(((Number) acc[0]).longValue(), ((Number) acc[1]).longValue());
        }
        for (Object[] pr : requestRepo.connectedFounderInvestorPairs()) {
            connectedEntsByInvestor.computeIfAbsent(((Number) pr[1]).longValue(), k -> new HashSet<>()).add(((Number) pr[0]).longValue());
        }

        String search = (q != null) ? q.trim().toLowerCase() : "";
        String typeFilter = (investorType != null && !investorType.equalsIgnoreCase("ALL")) ? investorType.trim().toLowerCase() : "";
        String indFilter = (industry != null && !industry.equalsIgnoreCase("ALL")) ? industry.trim().toLowerCase() : "";
        String stgFilter = (stage != null && !stage.equalsIgnoreCase("ALL")) ? stage.trim().toLowerCase() : "";
        String statFilter = (status != null && !status.equalsIgnoreCase("ALL")) ? status.trim().toLowerCase() : "";

        List<Map<String, Object>> list = new ArrayList<>();
        for (User u : investors) {
            String invType = u.getInvestorType() != null && !u.getInvestorType().isBlank() ? u.getInvestorType() : "Investor";
            String org = u.getOrganization() != null && !u.getOrganization().isBlank() ? u.getOrganization() : "";
            String indPref = u.getIndustryPreferences() != null && !u.getIndustryPreferences().isBlank() ? u.getIndustryPreferences() : "";
            String stgPref = u.getStagePreferences() != null && !u.getStagePreferences().isBlank() ? u.getStagePreferences() : "";
            String loc = u.getLocationPreferences() != null && !u.getLocationPreferences().isBlank() ? u.getLocationPreferences() : (u.getPreferredGeography() != null ? u.getPreferredGeography() : "");

            if (!search.isBlank()) {
                boolean matchName = u.getName() != null && u.getName().toLowerCase().contains(search);
                boolean matchEmail = u.getEmail() != null && u.getEmail().toLowerCase().contains(search);
                boolean matchMobile = u.getMobileNumber() != null && u.getMobileNumber().contains(search);
                boolean matchOrg = org.toLowerCase().contains(search);
                boolean matchType = invType.toLowerCase().contains(search);
                boolean matchInd = indPref.toLowerCase().contains(search);
                boolean matchLoc = loc.toLowerCase().contains(search);
                if (!matchName && !matchEmail && !matchMobile && !matchOrg && !matchType && !matchInd && !matchLoc) continue;
            }

            if (!typeFilter.isBlank() && !invType.toLowerCase().contains(typeFilter)) continue;
            if (!indFilter.isBlank() && !indPref.toLowerCase().contains(indFilter)) continue;
            if (!stgFilter.isBlank() && !stgPref.toLowerCase().contains(stgFilter)) continue;

            String accountStatus = u.getAccountStatus() != null ? u.getAccountStatus() : "ACTIVE";
            String verStatus = u.getVerificationStatus() != null ? u.getVerificationStatus() : "UNVERIFIED";
            if (!statFilter.isBlank()) {
                if ("SUSPENDED".equalsIgnoreCase(statFilter)) {
                    if (!"SUSPENDED".equalsIgnoreCase(accountStatus)) continue;
                } else if ("VERIFIED".equalsIgnoreCase(statFilter)) {
                    if (!"VERIFIED".equalsIgnoreCase(verStatus)) continue;
                } else if ("PENDING".equalsIgnoreCase(statFilter) || "UNVERIFIED".equalsIgnoreCase(statFilter)) {
                    if ("VERIFIED".equalsIgnoreCase(verStatus)) continue;
                } else if (!accountStatus.equalsIgnoreCase(statFilter)) {
                    continue;
                }
            }

            int connectedCount = connectedEntsByInvestor.getOrDefault(u.getId(), Collections.emptySet()).size();
            long activeCount = activeConnectionsByInvestor.getOrDefault(u.getId(), 0L);

            Long minT = u.getInvestmentMin();
            Long maxT = u.getInvestmentMax();

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", u.getId());
            item.put("name", u.getName());
            item.put("email", u.getEmail());
            item.put("mobileNumber", u.getMobileNumber());
            item.put("photoUrl", u.getPhotoUrl());
            item.put("organization", org);
            item.put("investorType", invType);
            item.put("investmentInterests", Objects.toString(u.getInvestmentInterests(), indPref));
            item.put("preferredIndustries", indPref);
            item.put("preferredStages", stgPref);
            item.put("investmentMin", minT);
            item.put("investmentMax", maxT);
            item.put("ticketRange", (minT != null && maxT != null) ? formatTicket(minT, maxT) : "Flexible");
            item.put("location", loc);
            item.put("designation", u.getDesignation() != null ? u.getDesignation() : "");
            boolean isVer = "VERIFIED".equalsIgnoreCase(Objects.toString(u.getVerificationStatus(), ""));
            item.put("isVerified", isVer);
            item.put("verificationStatus", u.getVerificationStatus() != null ? u.getVerificationStatus() : (isVer ? "VERIFIED" : "UNVERIFIED"));
            item.put("profileCompletion", u.getProfileCompletion() != null ? u.getProfileCompletion() : (isVer ? 100 : 85));
            item.put("missingDetails", u.getMissingDetails() != null ? u.getMissingDetails() : "");
            item.put("verificationDate", u.getVerificationDate() != null ? u.getVerificationDate().toString() : null);
            item.put("portfolioCount", activeCount);
            item.put("accountStatus", accountStatus);
            item.put("emailVerified",u.getEmailVerified());
            item.put("registrationDate", u.getCreatedAt() != null ? u.getCreatedAt().toString() : Instant.now().toString());
            item.put("connectedEntrepreneursCount", connectedCount);
            item.put("activeConnectionsCount", activeCount);
            list.add(item);
        }

        // Sorting
        if ("name".equalsIgnoreCase(sort)) {
            list.sort(Comparator.comparing(a -> String.valueOf(a.get("name")).toLowerCase()));
        } else if ("ticket".equalsIgnoreCase(sort)) {
            list.sort((a, b) -> Long.compare((Long) b.get("investmentMax"), (Long) a.get("investmentMax")));
        } else if ("connections".equalsIgnoreCase(sort)) {
            list.sort((a, b) -> Integer.compare((Integer) b.get("connectedEntrepreneursCount"), (Integer) a.get("connectedEntrepreneursCount")));
        } else {
            list.sort((a, b) -> String.valueOf(b.get("registrationDate")).compareTo(String.valueOf(a.get("registrationDate"))));
        }

        int total = list.size();
        int safePage = Math.max(1, page);
        int safeLimit = Math.max(1, limit);
        int fromIndex = Math.min((safePage - 1) * safeLimit, total);
        int toIndex = Math.min(fromIndex + safeLimit, total);
        List<Map<String, Object>> paginated = list.subList(fromIndex, toIndex);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("items", paginated);
        result.put("total", total);
        result.put("page", safePage);
        result.put("limit", safeLimit);
        result.put("totalPages", (int) Math.ceil((double) total / safeLimit));
        return result;
    }

    /**
     * 15. ENTREPRENEUR PROFILE DETAIL
     * Full profile + network summary + connected investors list.
     */
    @GetMapping("/accounts/entrepreneurs/{id}")
    public Map<String, Object> getEntrepreneurDetails(@PathVariable Long id, HttpServletRequest r) {
        me(r);
        User u = userRepo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Entrepreneur not found"));
        if (u.getRole() != Role.ENTREPRENEUR) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Specified account is not an entrepreneur");
        }

        List<Startup> startups = startupRepo.findByFounderOrderByCreatedAtDesc(u);
        List<InvestmentRequest> reqs = requestRepo.findByStartupFounderSafe(u);

        long activeConnections = 0;
        long pendingConnections = 0;
        Set<Long> uniqueInvestors = new HashSet<>();
        List<Map<String, Object>> connectedInvestors = new ArrayList<>();

        for (InvestmentRequest req : reqs) {
            if (req.getInvestor() != null) {
                uniqueInvestors.add(req.getInvestor().getId());
                if ("ACCEPTED".equalsIgnoreCase(req.getStatus())) activeConnections++;
                else if ("PENDING".equalsIgnoreCase(req.getStatus())) pendingConnections++;

                // Fetch message count in the conversation if one exists
                Optional<Conversation> room = conversationRepo.findByRequest(req);
                long msgCount = 0;
                Instant lastMsgTime = null;
                if (room.isPresent()) {
                    List<Message> msgs = messageRepo.findByRoomSafe(room.get());
                    msgCount = msgs.size();
                    if (!msgs.isEmpty()) {
                        lastMsgTime = msgs.get(msgs.size() - 1).getCreatedAt();
                    }
                }

                User inv = req.getInvestor();
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("connectionId", req.getId());
                item.put("investorId", inv.getId());
                item.put("investorName", inv.getName());
                item.put("investorEmail", inv.getEmail());
                item.put("investorPhotoUrl", inv.getPhotoUrl());
                item.put("organization", Objects.toString(inv.getOrganization(), "Private Fund"));
                item.put("investorType", Objects.toString(inv.getInvestorType(), "Angel / Syndicate"));
                item.put("location", Objects.toString(inv.getLocationPreferences(), "Pan-India"));
                item.put("startupId", req.getStartup() != null ? req.getStartup().getId() : null);
                item.put("startupName", req.getStartup() != null ? req.getStartup().getName() : "Startup");
                item.put("status", req.getStatus());
                item.put("connectionDate", req.getCreatedAt() != null ? req.getCreatedAt().toString() : null);
                item.put("investmentAmount", req.getInvestmentAmount());
                item.put("equityRequested", req.getEquityRequested());
                item.put("message", Objects.toString(req.getMessage(), ""));
                item.put("messagesCount", msgCount);
                item.put("lastActivity", lastMsgTime != null ? lastMsgTime.toString() : (req.getCreatedAt() != null ? req.getCreatedAt().toString() : null));
                connectedInvestors.add(item);
            }
        }

        Startup primary = !startups.isEmpty() ? startups.get(0) : null;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", u.getId());
        res.put("name", u.getName());
        res.put("email", u.getEmail());
        res.put("mobileNumber", u.getMobileNumber());
        res.put("photoUrl", u.getPhotoUrl());
        res.put("bio", Objects.toString(u.getBio(), "Entrepreneur on StartupBridge"));
        res.put("location", primary != null && primary.getLocation() != null ? primary.getLocation() : Objects.toString(u.getLocationPreferences(), "India"));
        res.put("website", primary != null ? Objects.toString(primary.getWebsite(), "") : Objects.toString(u.getWebsite(), ""));
        res.put("linkedin", Objects.toString(u.getLinkedin(), ""));
        res.put("accountStatus", u.getAccountStatus() != null ? u.getAccountStatus() : "ACTIVE");
        res.put("registrationDate", u.getCreatedAt() != null ? u.getCreatedAt().toString() : Instant.now().toString());

        // Startup info
        res.put("hasStartup", primary != null);
        if (primary != null) {
            Map<String, Object> st = new LinkedHashMap<>();
            st.put("id", primary.getId());
            st.put("name", primary.getName());
            st.put("startupCode", primary.getStartupCode());
            st.put("industry", primary.getIndustry());
            st.put("stage", primary.getFundingStage());
            st.put("fundingRequired", primary.getFundingRequired());
            st.put("fundingRaised", primary.getPreviousFunding());
            st.put("valuation", primary.getValuation());
            st.put("foundedYear", primary.getFoundedYear());
            st.put("website", primary.getWebsite());
            st.put("problem", primary.getProblem());
            st.put("solution", primary.getSolution());
            st.put("status", primary.getStatus());
            res.put("startup", st);
        } else {
            res.put("startup", null);
        }

        // Network Summary (Section 15)
        Map<String, Object> netSummary = new LinkedHashMap<>();
        netSummary.put("totalInvestors", uniqueInvestors.size());
        netSummary.put("activeConnections", activeConnections);
        netSummary.put("pendingConnections", pendingConnections);
        res.put("networkSummary", netSummary);

        res.put("connectedInvestors", connectedInvestors);
        return res;
    }

    /**
     * 15. INVESTOR PROFILE DETAIL
     * Full profile + network summary + connected entrepreneurs list.
     */
    @GetMapping("/accounts/investors/{id}")
    public Map<String, Object> getInvestorDetails(@PathVariable Long id, HttpServletRequest r) {
        me(r);
        User u = userRepo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Investor not found"));
        if (u.getRole() != Role.INVESTOR) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Specified account is not an investor");
        }

        List<InvestmentRequest> reqs = requestRepo.findByInvestorSafe(u);

        long activeConnections = 0;
        long pendingConnections = 0;
        Set<Long> uniqueEntrepreneurs = new HashSet<>();
        List<Map<String, Object>> connectedEntrepreneurs = new ArrayList<>();

        for (InvestmentRequest req : reqs) {
            if (req.getStartup() != null && req.getStartup().getFounder() != null) {
                User founder = req.getStartup().getFounder();
                uniqueEntrepreneurs.add(founder.getId());
                if ("ACCEPTED".equalsIgnoreCase(req.getStatus())) activeConnections++;
                else if ("PENDING".equalsIgnoreCase(req.getStatus())) pendingConnections++;

                Optional<Conversation> room = conversationRepo.findByRequest(req);
                long msgCount = 0;
                Instant lastMsgTime = null;
                if (room.isPresent()) {
                    List<Message> msgs = messageRepo.findByRoomSafe(room.get());
                    msgCount = msgs.size();
                    if (!msgs.isEmpty()) {
                        lastMsgTime = msgs.get(msgs.size() - 1).getCreatedAt();
                    }
                }

                Startup s = req.getStartup();
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("connectionId", req.getId());
                item.put("entrepreneurId", founder.getId());
                item.put("entrepreneurName", founder.getName());
                item.put("entrepreneurEmail", founder.getEmail());
                item.put("entrepreneurPhotoUrl", founder.getPhotoUrl());
                item.put("startupId", s.getId());
                item.put("startupName", s.getName());
                item.put("industry", Objects.toString(s.getIndustry(), "Technology"));
                item.put("stage", Objects.toString(s.getFundingStage(), "Seed"));
                item.put("location", Objects.toString(s.getLocation(), "India"));
                item.put("fundingRequired", s.getFundingRequired() != null ? s.getFundingRequired() : 0L);
                item.put("fundingRaised", s.getPreviousFunding() != null ? s.getPreviousFunding() : "₹0");
                item.put("status", req.getStatus());
                item.put("connectionDate", req.getCreatedAt() != null ? req.getCreatedAt().toString() : null);
                item.put("investmentAmount", req.getInvestmentAmount());
                item.put("equityRequested", req.getEquityRequested());
                item.put("message", Objects.toString(req.getMessage(), ""));
                item.put("messagesCount", msgCount);
                item.put("lastActivity", lastMsgTime != null ? lastMsgTime.toString() : (req.getCreatedAt() != null ? req.getCreatedAt().toString() : null));
                connectedEntrepreneurs.add(item);
            }
        }

        Long minT = u.getInvestmentMin();
        Long maxT = u.getInvestmentMax();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", u.getId());
        res.put("name", u.getName());
        res.put("email", u.getEmail());
        res.put("photoUrl", u.getPhotoUrl());
        res.put("bio", Objects.toString(u.getBio(), ""));
        res.put("organization", Objects.toString(u.getOrganization(), ""));
        res.put("investorType", Objects.toString(u.getInvestorType(), ""));
        res.put("location", Objects.toString(u.getLocationPreferences(), ""));
        res.put("website", Objects.toString(u.getWebsite(), ""));
        res.put("linkedin", Objects.toString(u.getLinkedin(), ""));
        res.put("investmentInterests", Objects.toString(u.getInvestmentInterests(), ""));
        res.put("preferredIndustries", Objects.toString(u.getIndustryPreferences(), ""));
        res.put("preferredStages", Objects.toString(u.getStagePreferences(), ""));
        res.put("investmentMin", minT);
        res.put("investmentMax", maxT);
        res.put("ticketRange", (minT != null && maxT != null) ? formatTicket(minT, maxT) : "Flexible");
        res.put("investmentStrategy", Objects.toString(u.getInvestmentStrategy(), ""));
        res.put("riskPreference", Objects.toString(u.getRiskPreference(), ""));
        res.put("designation", u.getDesignation() != null ? u.getDesignation() : "");
        res.put("oneLiner", u.getOneLiner() != null ? u.getOneLiner() : "");
        userService.recalculateInvestorProfileCompletion(u);
        boolean isVerDetail = "VERIFIED".equalsIgnoreCase(u.getVerificationStatus());
        res.put("isVerified", isVerDetail);
        res.put("verificationStatus", u.getVerificationStatus() != null ? u.getVerificationStatus() : "UNVERIFIED");
        res.put("profileCompletion", u.getProfileCompletion() != null ? u.getProfileCompletion() : (isVerDetail ? 100 : 85));
        res.put("missingDetails", u.getMissingDetails() != null ? u.getMissingDetails() : "");
        res.put("verificationDate", u.getVerificationDate() != null ? u.getVerificationDate().toString() : null);
        res.put("accountStatus", u.getAccountStatus() != null ? u.getAccountStatus() : "ACTIVE");
        res.put("registrationDate", u.getCreatedAt() != null ? u.getCreatedAt().toString() : Instant.now().toString());

        // Network Summary (Section 15)
        Map<String, Object> netSummary = new LinkedHashMap<>();
        netSummary.put("totalConnections", reqs.size());
        netSummary.put("activeConnections", activeConnections);
        netSummary.put("pendingConnections", pendingConnections);
        netSummary.put("connectedEntrepreneurs", uniqueEntrepreneurs.size());
        res.put("networkSummary", netSummary);

        res.put("connectedEntrepreneurs", connectedEntrepreneurs);
        return res;
    }

    /**
     * 5. INVESTOR NETWORK PAGE
     * Dedicated page containing all investors with connected entrepreneurs counts and preview.
     */
    @GetMapping("/investor-network")
    public Map<String, Object> getInvestorNetwork(
            HttpServletRequest r,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "newest") String sort
    ) {
        me(r);
        List<User> investors = userRepo.findByRole(Role.INVESTOR);
        List<InvestmentRequest> allRequests = requestRepo.findAllSafe();

        // Map requests by investor id
        Map<Long, List<InvestmentRequest>> reqsByInvestor = new HashMap<>();
        for (InvestmentRequest req : allRequests) {
            if (req.getInvestor() != null && req.getInvestor().getId() != null) {
                reqsByInvestor.computeIfAbsent(req.getInvestor().getId(), k -> new ArrayList<>()).add(req);
            }
        }

        String search = (q != null) ? q.trim().toLowerCase() : "";
        String indFilter = (industry != null && !industry.equalsIgnoreCase("ALL")) ? industry.trim().toLowerCase() : "";
        String statFilter = (status != null && !status.equalsIgnoreCase("ALL")) ? status.trim().toLowerCase() : "";

        long totalNetworkConnections = allRequests.size();
        long activeNetworkConnections = 0;
        long pendingNetworkConnections = 0;
        long totalCapitalDiscussion = 0;

        for (InvestmentRequest req : allRequests) {
            if ("ACCEPTED".equalsIgnoreCase(req.getStatus())) activeNetworkConnections++;
            else if ("PENDING".equalsIgnoreCase(req.getStatus())) pendingNetworkConnections++;
            if (req.getInvestmentAmount() != null) {
                totalCapitalDiscussion += req.getInvestmentAmount();
            }
        }

        List<Map<String, Object>> cards = new ArrayList<>();
        for (User u : investors) {
            List<InvestmentRequest> invReqs = reqsByInvestor.getOrDefault(u.getId(), Collections.emptyList());

            String org = Objects.toString(u.getOrganization(), "");
            String invType = Objects.toString(u.getInvestorType(), "Angel Investor");
            String interests = Objects.toString(u.getIndustryPreferences(), Objects.toString(u.getInvestmentInterests(), ""));
            String loc = Objects.toString(u.getLocationPreferences(), Objects.toString(u.getPreferredGeography(), "India"));

            Set<Long> connectedEntIds = new HashSet<>();
            long activeCount = 0;
            long pendingCount = 0;
            List<Map<String, Object>> connectedList = new ArrayList<>();

            for (InvestmentRequest req : invReqs) {
                if (req.getStartup() != null && req.getStartup().getFounder() != null) {
                    User founder = req.getStartup().getFounder();
                    connectedEntIds.add(founder.getId());

                    if ("ACCEPTED".equalsIgnoreCase(req.getStatus())) activeCount++;
                    else if ("PENDING".equalsIgnoreCase(req.getStatus())) pendingCount++;

                    Map<String, Object> ent = new LinkedHashMap<>();
                    ent.put("connectionId", req.getId());
                    ent.put("entrepreneurId", founder.getId());
                    ent.put("entrepreneurName", founder.getName());
                    ent.put("entrepreneurPhotoUrl", founder.getPhotoUrl());
                    ent.put("entrepreneurEmail", founder.getEmail());
                    ent.put("startupId", req.getStartup().getId());
                    ent.put("startupName", req.getStartup().getName());
                    ent.put("startupSector", req.getStartup().getIndustry());
                    ent.put("industry", req.getStartup().getIndustry());
                    ent.put("status", req.getStatus());
                    ent.put("connectionDate", req.getCreatedAt() != null ? req.getCreatedAt().toString() : null);
                    ent.put("investmentAmount", req.getInvestmentAmount());
                    ent.put("equityRequested", req.getEquityRequested());
                    ent.put("message", req.getMessage());
                    connectedList.add(ent);
                }
            }

            // Search filter
            if (!search.isBlank()) {
                boolean matchInvestor = u.getName() != null && u.getName().toLowerCase().contains(search);
                boolean matchOrg = org.toLowerCase().contains(search);
                boolean matchInterests = interests.toLowerCase().contains(search);
                boolean matchLoc = loc.toLowerCase().contains(search);
                boolean matchEnt = connectedList.stream().anyMatch(p ->
                        String.valueOf(p.get("entrepreneurName")).toLowerCase().contains(search) ||
                        String.valueOf(p.get("startupName")).toLowerCase().contains(search) ||
                        String.valueOf(p.get("startupSector")).toLowerCase().contains(search)
                );
                if (!matchInvestor && !matchOrg && !matchInterests && !matchLoc && !matchEnt) continue;
            }

            if (!indFilter.isBlank() && !interests.toLowerCase().contains(indFilter)) continue;

            if ("connected".equalsIgnoreCase(statFilter) && connectedEntIds.isEmpty()) continue;
            if ("active".equalsIgnoreCase(statFilter) && activeCount == 0) continue;
            if ("pending".equalsIgnoreCase(statFilter) && pendingCount == 0) continue;

            Long minT = u.getInvestmentMin();
            Long maxT = u.getInvestmentMax();

            boolean isVer = "VERIFIED".equalsIgnoreCase(Objects.toString(u.getVerificationStatus(), ""));

            Map<String, Object> card = new LinkedHashMap<>();
            card.put("id", u.getId());
            card.put("name", u.getName());
            card.put("email", u.getEmail());
            card.put("photoUrl", u.getPhotoUrl());
            card.put("organization", org);
            card.put("designation", u.getDesignation() != null ? u.getDesignation() : "");
            card.put("investorType", invType);
            card.put("interests", interests);
            card.put("investmentSectors", interests);
            card.put("location", loc);
            card.put("ticketRange", (minT != null && maxT != null) ? formatTicket(minT, maxT) : (minT != null ? "From ₹" + formatCurrency(minT) : "Flexible"));
            card.put("investmentRange", (minT != null && maxT != null) ? formatTicket(minT, maxT) : (minT != null ? "From ₹" + formatCurrency(minT) : "Flexible"));
            card.put("isVerified", isVer);
            card.put("verificationStatus", u.getVerificationStatus() != null ? u.getVerificationStatus() : (isVer ? "VERIFIED" : "UNVERIFIED"));
            card.put("profileCompletion", u.getProfileCompletion() != null ? u.getProfileCompletion() : (isVer ? 100 : 70));
            card.put("connectedEntrepreneursCount", connectedEntIds.size());
            card.put("activeConnectionsCount", activeCount);
            card.put("pendingConnectionsCount", pendingCount);
            card.put("connectedEntrepreneurs", connectedList);
            card.put("connectedEntrepreneursPreview", connectedList.stream().limit(3).toList());
            cards.add(card);
        }

        // Sorting
        if ("connections".equalsIgnoreCase(sort)) {
            cards.sort((a, b) -> Integer.compare((Integer) b.get("connectedEntrepreneursCount"), (Integer) a.get("connectedEntrepreneursCount")));
        } else if ("name".equalsIgnoreCase(sort)) {
            cards.sort(Comparator.comparing(a -> String.valueOf(a.get("name")).toLowerCase()));
        } else {
            cards.sort((a, b) -> Integer.compare((Integer) b.get("connectedEntrepreneursCount"), (Integer) a.get("connectedEntrepreneursCount")));
        }

        Map<String, Object> res = new LinkedHashMap<>();
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalNetworkConnections", totalNetworkConnections);
        stats.put("activeNetworkConnections", activeNetworkConnections);
        stats.put("pendingNetworkConnections", pendingNetworkConnections);
        stats.put("totalCapitalDiscussion", totalCapitalDiscussion);
        stats.put("totalInvestors", investors.size());
        stats.put("totalEntrepreneurs", userRepo.countByRole(Role.ENTREPRENEUR));
        res.put("stats", stats);
        res.put("investors", cards);
        return res;
    }

    /**
     * 6. CLICK INVESTOR -> SHOW CONNECTED ENTREPRENEURS
     * Returns investor details + list of all connected entrepreneurs.
     */
    @GetMapping("/investor-network/{investorId}/entrepreneurs")
    public Map<String, Object> getInvestorConnectedEntrepreneurs(@PathVariable Long investorId, HttpServletRequest r) {
        return getInvestorDetails(investorId, r);
    }

    /**
     * 8. BIDIRECTIONAL: SHOW CONNECTED INVESTORS FOR ENTREPRENEUR
     * Returns entrepreneur details + list of all connected investors.
     */
    @GetMapping("/entrepreneurs/{entrepreneurId}/investors")
    public Map<String, Object> getEntrepreneurConnectedInvestors(@PathVariable Long entrepreneurId, HttpServletRequest r) {
        return getEntrepreneurDetails(entrepreneurId, r);
    }

    /**
     * 7. CONNECTION DETAILS
     * Complete relationship information between Investor and Entrepreneur.
     */
    @GetMapping("/connections/{connectionId}")
    public Map<String, Object> getConnectionDetails(@PathVariable Long connectionId, HttpServletRequest r) {
        me(r);
        InvestmentRequest req = requestRepo.findByIdSafe(connectionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Connection record not found"));

        User inv = req.getInvestor();
        Startup s = req.getStartup();
        User founder = s != null ? s.getFounder() : null;

        Optional<Conversation> room = conversationRepo.findByRequest(req);
        long messageCount = 0;
        Instant lastInteraction = req.getCreatedAt();
        if (room.isPresent()) {
            List<Message> msgs = messageRepo.findByRoomSafe(room.get());
            messageCount = msgs.size();
            if (!msgs.isEmpty()) {
                lastInteraction = msgs.get(msgs.size() - 1).getCreatedAt();
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("connectionId", req.getId());
        res.put("connectionStatus", req.getStatus());
        res.put("connectionCreated", req.getCreatedAt() != null ? req.getCreatedAt().toString() : null);
        res.put("connectionType", "Investor â†’ Entrepreneur");
        res.put("conversationId", room.map(Conversation::getId).orElse(null));
        res.put("messagesCount", messageCount);
        res.put("lastInteraction", lastInteraction != null ? lastInteraction.toString() : null);

        // Funding discussions
        res.put("investmentAmount", req.getInvestmentAmount());
        res.put("equityRequested", req.getEquityRequested());
        res.put("proposalMessage", Objects.toString(req.getMessage(), ""));

        // Investor side
        Map<String, Object> invInfo = new LinkedHashMap<>();
        invInfo.put("id", inv.getId());
        invInfo.put("name", inv.getName());
        invInfo.put("email", inv.getEmail());
        invInfo.put("photoUrl", inv.getPhotoUrl());
        invInfo.put("organization", Objects.toString(inv.getOrganization(), "Private Fund"));
        invInfo.put("investorType", Objects.toString(inv.getInvestorType(), "Angel / Syndicate"));
        invInfo.put("location", Objects.toString(inv.getLocationPreferences(), "Pan-India"));
        res.put("investor", invInfo);

        // Entrepreneur side
        Map<String, Object> entInfo = new LinkedHashMap<>();
        if (founder != null) {
            entInfo.put("id", founder.getId());
            entInfo.put("name", founder.getName());
            entInfo.put("email", founder.getEmail());
            entInfo.put("photoUrl", founder.getPhotoUrl());
            entInfo.put("location", Objects.toString(founder.getLocationPreferences(), "India"));
        }
        res.put("entrepreneur", entInfo);

        // Startup side
        Map<String, Object> stInfo = new LinkedHashMap<>();
        if (s != null) {
            stInfo.put("id", s.getId());
            stInfo.put("name", s.getName());
            stInfo.put("industry", s.getIndustry());
            stInfo.put("stage", s.getFundingStage());
            stInfo.put("fundingRequired", s.getFundingRequired());
            stInfo.put("fundingRaised", s.getPreviousFunding());
            stInfo.put("valuation", s.getValuation());
            stInfo.put("location", s.getLocation());
            stInfo.put("website", s.getWebsite());
        }
        res.put("startup", stInfo);

        return res;
    }

    /**
     * Change account status (ACTIVE / SUSPENDED) for a non-admin account.
     */
    @PatchMapping("/accounts/{id}/status")
    public Map<String, Object> changeAccountStatus(@PathVariable Long id, @RequestBody Map<String, String> body, HttpServletRequest r) {
        User admin = me(r);
        User target = userRepo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (target.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Administrator accounts cannot be modified from this portal.");
        }
        if (admin.getId().equals(target.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot change your own account status.");
        }
        String status = body.getOrDefault("status", "ACTIVE").trim().toUpperCase();
        if (!"ACTIVE".equals(status) && !"SUSPENDED".equals(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Supported account status values: ACTIVE, SUSPENDED.");
        }
        target.setAccountStatus(status);
        userRepo.save(target);

        AuditLog log = new AuditLog();
        log.setUser(admin);
        String note=body.getOrDefault("reason","").trim();
        log.setAction("Account status changed to " + status+(note.isEmpty()?"":" - "+note.substring(0,Math.min(105,note.length()))));
        log.setEntityType("USER");
        log.setEntityId(target.getId());
        auditRepo.save(log);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("id", target.getId());
        res.put("accountStatus", status);
        return res;
    }

    /**
     * Permanently delete a non-admin account.
     */
    @org.springframework.transaction.annotation.Transactional
    @DeleteMapping("/accounts/{id}")
    public Map<String, Object> deleteAccount(@PathVariable Long id, HttpServletRequest r) {
        User admin = me(r);
        User target = userRepo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        if (target.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Administrator accounts cannot be deleted.");
        }
        if (admin.getId().equals(target.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot delete your own account from this portal.");
        }

        if(target.getRole()==Role.STUDENT)throw new ResponseStatusException(HttpStatus.CONFLICT,"Decide the student request in Support tickets.");
        AuditLog log = new AuditLog();
        log.setUser(admin);
        log.setAction("Account permanently deleted");
        log.setEntityType("USER");
        log.setEntityId(target.getId());
        auditRepo.saveAndFlush(log);

        userService.delete(target);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Account permanently deleted from database.");
        return res;
    }

    private String formatTicket(Long min, Long max) {
        String sMin = formatCurrency(min);
        String sMax = formatCurrency(max);
        return "₹" + sMin + " – ₹" + sMax;
    }

    private String formatCurrency(Long val) {
        if (val == null || val == 0) return "0";
        if (val >= 10000000) {
            double cr = val / 10000000.0;
            return String.format(Locale.US, "%.1f Cr", cr).replaceAll("\\.0 Cr", " Cr");
        }
        if (val >= 100000) {
            double l = val / 100000.0;
            return String.format(Locale.US, "%.1f L", l).replaceAll("\\.0 L", " L");
        }
        return String.valueOf(val);
    }
}

