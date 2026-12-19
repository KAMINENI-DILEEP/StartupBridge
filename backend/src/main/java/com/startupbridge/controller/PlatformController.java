package com.startupbridge.controller;
import com.startupbridge.entity.*; import com.startupbridge.repository.*; import com.startupbridge.service.UserService; import jakarta.servlet.http.HttpServletRequest; import org.springframework.http.*; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException; import org.springframework.web.multipart.MultipartFile; import org.springframework.beans.factory.annotation.Autowired; import org.springframework.transaction.annotation.Transactional; import java.time.*; import java.util.*; import java.nio.file.*; import java.security.MessageDigest;
@RestController @RequestMapping("/api") public class PlatformController {
@Autowired com.startupbridge.messaging.MessagingEvents sbEvents;
@Autowired com.startupbridge.review.ReviewService reviews;
@Autowired com.startupbridge.review.WatchService watch;
@Autowired com.startupbridge.review.Offers offers;
@Autowired com.startupbridge.service.StartupDeletionService deletion;
@Autowired com.startupbridge.service.PrivacyService privacy;
@Autowired com.startupbridge.service.NotificationService notificationService;
/** Number of entries rendered by the Admin dashboard "Recent Audit Actions" panel. */
private static final int RECENT_AUDIT_PANEL_SIZE = 8;
final UserService users; final StartupRepository startups; final UserRepository userRepo; final InvestmentRequestRepository requests; final TeamMemberRepository teams; final StartupUpdateRepository updates; final MilestoneRepository milestones; final FollowRepository follows; final ConversationRepository conversations; final MessageRepository messages; final DocumentRepository docs;  final NotificationRepository notes; final SavedSearchRepository searches; final ReportRepository reports; final AuditLogRepository audit; final ConversationDeletionRepository conversationDeletions;
public PlatformController(UserService u,StartupRepository s,UserRepository ur,InvestmentRequestRepository r,TeamMemberRepository t,StartupUpdateRepository up,MilestoneRepository m,FollowRepository f,ConversationRepository cr,MessageRepository mr,DocumentRepository d,NotificationRepository n,SavedSearchRepository ss,ReportRepository rp,AuditLogRepository al,ConversationDeletionRepository cd){users=u;startups=s;userRepo=ur;requests=r;teams=t;updates=up;milestones=m;follows=f;conversations=cr;messages=mr;docs=d;notes=n;searches=ss;reports=rp;audit=al;conversationDeletions=cd;}
User me(HttpServletRequest r){if(r.getUserPrincipal()==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Authentication required");return users.byPrincipal(r.getUserPrincipal().getName());}
Map<String,Object> user(User u,User viewer){Map<String,Object> m=new LinkedHashMap<>(privacy.publicUserSummary(u,viewer));m.putIfAbsent("email","");m.putIfAbsent("organization","");m.putIfAbsent("investorType","");if(!m.containsKey("location")){boolean show=privacy.isSelf(viewer,u)||privacy.isAdmin(viewer)||privacy.preferenceFor(u).isShowInvestorPreferences();m.put("location",show?Objects.toString(u.getLocationPreferences(),""):"");}return m;}
Map<String,Object> startup(Startup s,User viewer){if(s.getStartupCode()==null||s.getStartupCode().isBlank()){s.setStartupCode(generateStartupCode(s.getName(),s.getFounder().getEmail()));startups.save(s);}Map<String,Object> m=new LinkedHashMap<>();m.put("id",s.getId());m.put("startupCode",s.getStartupCode());m.put("name",s.getName());m.put("logoUrl",s.getLogoUrl());m.put("bannerUrl",s.getBannerUrl());m.put("industry",s.getIndustry());m.put("category",s.getCategory());m.put("fundingStage",s.getFundingStage());m.put("foundedYear",s.getFoundedYear());m.put("location",s.getLocation());m.put("website",s.getWebsite());m.put("problem",s.getProblem());m.put("solution",s.getSolution());m.put("productDetails",s.getProductDetails());m.put("businessModel",s.getBusinessModel());m.put("targetCustomers",s.getTargetCustomers());m.put("marketSize",s.getMarketSize());m.put("competitors",s.getCompetitors());m.put("competitiveAdvantage",s.getCompetitiveAdvantage());m.put("revenueModel",s.getRevenueModel());m.put("currentRevenue",s.getCurrentRevenue());m.put("monthlyExpenses",s.getMonthlyExpenses());m.put("burnRate",s.getBurnRate());m.put("runwayMonths",s.getRunwayMonths());m.put("valuation",s.getValuation());m.put("fundingRequired",s.getFundingRequired());m.put("minimumInvestment",s.getMinimumInvestment());m.put("equityOffered",s.getEquityOffered());m.put("previousFunding",s.getPreviousFunding());m.put("tractionMetrics",s.getTractionMetrics());m.put("customerStatistics",s.getCustomerStatistics());m.put("status",s.getStatus());m.put("verificationStatus",s.getVerificationStatus());m.put("createdAt",s.getCreatedAt());m.put("platformScore",s.getPlatformScore());m.put("founder",user(s.getFounder(),viewer));m.put("fundingProgress",0L);m.put("technology",s.getTechnology());return watch.protect(s,viewer,m);}
private static org.springframework.data.jpa.domain.Specification<Startup> browseSpec(String q,String ind,String stg){return (root,query,cb)->{List<jakarta.persistence.criteria.Predicate> ps=new ArrayList<>();ps.add(cb.equal(root.get("status"),"APPROVED"));if(!q.isBlank()){ps.add(cb.isFalse(root.get("stealth")));String like="%"+q+"%";ps.add(cb.or(cb.like(root.get("name"),like),cb.like(root.get("problem"),like),cb.like(root.get("industry"),like)));}if(!ind.isBlank())ps.add(cb.equal(cb.upper(root.get("industry")),ind.toUpperCase(Locale.ROOT)));if(!stg.isBlank())ps.add(cb.equal(cb.upper(root.get("fundingStage")),stg.toUpperCase(Locale.ROOT)));return cb.and(ps.toArray(new jakarta.persistence.criteria.Predicate[0]));};}
Map<String,Object> card(Startup s,User viewer){Map<String,Object> m=new LinkedHashMap<>();m.put("id",s.getId());m.put("startupCode",Objects.toString(s.getStartupCode(),""));m.put("name",s.getName());m.put("logoUrl",s.getLogoUrl());m.put("bannerUrl",s.getBannerUrl());m.put("industry",s.getIndustry());m.put("category",s.getCategory());m.put("fundingStage",s.getFundingStage());m.put("foundedYear",s.getFoundedYear());m.put("location",s.getLocation());m.put("website",s.getWebsite());m.put("problem",s.getProblem());m.put("solution",s.getSolution());m.put("productDetails",s.getProductDetails());m.put("businessModel",s.getBusinessModel());m.put("targetCustomers",s.getTargetCustomers());m.put("marketSize",s.getMarketSize());m.put("competitors",s.getCompetitors());m.put("competitiveAdvantage",s.getCompetitiveAdvantage());m.put("revenueModel",s.getRevenueModel());m.put("currentRevenue",s.getCurrentRevenue());m.put("monthlyExpenses",s.getMonthlyExpenses());m.put("burnRate",s.getBurnRate());m.put("runwayMonths",s.getRunwayMonths());m.put("valuation",s.getValuation());m.put("fundingRequired",s.getFundingRequired());m.put("minimumInvestment",s.getMinimumInvestment());m.put("equityOffered",s.getEquityOffered());m.put("previousFunding",s.getPreviousFunding());m.put("tractionMetrics",s.getTractionMetrics());m.put("customerStatistics",s.getCustomerStatistics());m.put("status",s.getStatus());m.put("platformScore",s.getPlatformScore());m.put("founder",user(s.getFounder(),viewer));m.put("fundingProgress",0L);m.put("technology",s.getTechnology());return watch.protect(s,viewer,m);}
@org.springframework.beans.factory.annotation.Autowired org.springframework.jdbc.core.JdbcTemplate titleDb;
@Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) @PostMapping("/startups") public Map<String,Object> createStartup(@RequestBody Map<String,Object> p,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ENTREPRENEUR)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Founder account required");Startup s=new Startup();s.setFounder(u);applyStartup(s,p);com.startupbridge.review.Titles.status(titleDb,s.getName(),s.getId()==null?0:s.getId(),s.getFounder().getId(),true);if(s.getStartupCode()==null||s.getStartupCode().isBlank())s.setStartupCode(generateStartupCode(s.getName(),u.getEmail()));s.setStatus("DRAFT");s.setPlatformScore(score(s));Startup saved=startups.save(s);saveTeam(saved,p);return startup(saved,u);}
void notifyAdmins(String text){notifyAdmins(text,null,null);}
void notifyAdmins(String text,String targetType,Long targetId){List<User> as=userRepo.findByRole(Role.ADMIN);for(User a:as){if(a!=null)notify(a,text,"approval",targetType,targetId);}}
@Transactional(isolation=org.springframework.transaction.annotation.Isolation.READ_COMMITTED) @PutMapping("/startups/{id}") public Map<String,Object> updateStartup(@PathVariable Long id,@RequestBody Map<String,Object> p,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ENTREPRENEUR&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Entrepreneur access is required to create or edit startup drafts.");Startup s=reviews.lock(id);if(!s.getFounder().getId().equals(u.getId())&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Not allowed");reviews.editable(s);applyStartup(s,p);com.startupbridge.review.Titles.status(titleDb,s.getName(),s.getId()==null?0:s.getId(),s.getFounder().getId(),true);saveTeam(s,p);s.setStatus("DRAFT");s.setVerificationStatus("INCOMPLETE");s.setUpdatedAt(Instant.now());s.setPlatformScore(score(s));return startup(startups.save(s),u);}
@DeleteMapping("/startups/{id}") public Map<String,Object> deleteStartup(@PathVariable Long id,HttpServletRequest r){User u=me(r);Startup s=getStartup(id);boolean admin=u.getRole()==Role.ADMIN;if(!admin){if(u.getRole()!=Role.ENTREPRENEUR||!s.getFounder().getId().equals(u.getId()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Not allowed");if("APPROVED".equalsIgnoreCase(s.getStatus())||"PAUSED".equalsIgnoreCase(s.getStatus()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Approved startups cannot be deleted.");}String name=s.getName();User founder=s.getFounder();deletion.deleteStartup(s);if(admin&&founder!=null)notify(founder,"An administrator removed your startup "+name+".");return Map.of("success",true,"id",id);}
String generateStartupCode(String name,String email){try{String base=(name==null?"ENT":name.replaceAll("[^A-Za-z0-9]","")).toUpperCase();base=base.length()>3?base.substring(0,3):String.format("%-3s",base).replace(" ","X");String source=base+":"+(email==null?"":email);byte[] h=MessageDigest.getInstance("SHA-256").digest(source.getBytes(java.nio.charset.StandardCharsets.UTF_8));int n=((h[0]&255)<<16)|((h[1]&255)<<8)|(h[2]&255);String mid=String.format("%02X%02X",h[3]&255,h[4]&255);String code=String.format("STP-%s-%s-%03d",base,mid,n%1000);if(startups.findByStartupCode(code).isPresent())code="STP-"+base+"-"+mid+"-"+String.format("%03d",Math.abs(n+System.nanoTime())%1000);return code;}catch(Exception e){return "STP-"+String.format("%03d",Math.abs((String.valueOf(name)+email).hashCode())%1000);}}

private void saveTeam(Startup s,Map<String,Object> p){
    if(!(p.get("team") instanceof List<?> entries))return;
    if(entries.size()>100)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Limit team members to 100.");
    var existing=new ArrayList<>(teams.findByStartup(s));
    for(Object raw:entries)if(raw instanceof Map<?,?> item){
        String name=Objects.toString(item.get("name"),"").strip();
        String role=Objects.toString(item.get("role"),"").strip();
        if(name.isBlank()||name.length()>120||role.length()>120)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Check team names and roles (120 characters each).");
        var member=existing.stream().filter(m->name.equals(m.getName())).findFirst().orElseGet(TeamMember::new);
        existing.remove(member);member.setStartup(s);member.setName(name);member.setRole(role);teams.save(member);
    }
    teams.deleteAll(existing);
}
void applyStartup(Startup s,Map<String,Object> p){
    if(Objects.toString(p.getOrDefault("name",s.getName()),"").isBlank()||Objects.toString(p.getOrDefault("industry",s.getIndustry()),"").isBlank())
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Enter the startup name and industry.");
    if(p.containsKey("stealth"))s.setStealth(Boolean.TRUE.equals(p.get("stealth")));str(s,p,"technology",s::setTechnology);str(s,p,"name",s::setName);str(s,p,"logoUrl",s::setLogoUrl);str(s,p,"bannerUrl",s::setBannerUrl);str(s,p,"industry",s::setIndustry);str(s,p,"category",s::setCategory);str(s,p,"fundingStage",s::setFundingStage);numi(s,p,"foundedYear",s::setFoundedYear);str(s,p,"location",s::setLocation);str(s,p,"website",s::setWebsite);str(s,p,"socialLinks",s::setSocialLinks);str(s,p,"problem",s::setProblem);str(s,p,"solution",s::setSolution);str(s,p,"productDetails",s::setProductDetails);str(s,p,"businessModel",s::setBusinessModel);str(s,p,"targetCustomers",s::setTargetCustomers);numl(s,p,"marketSize",s::setMarketSize);str(s,p,"competitors",s::setCompetitors);str(s,p,"competitiveAdvantage",s::setCompetitiveAdvantage);str(s,p,"revenueModel",s::setRevenueModel);numl(s,p,"currentRevenue",s::setCurrentRevenue);numl(s,p,"monthlyExpenses",s::setMonthlyExpenses);numl(s,p,"burnRate",s::setBurnRate);numi(s,p,"runwayMonths",s::setRunwayMonths);numl(s,p,"valuation",s::setValuation);numl(s,p,"fundingRequired",s::setFundingRequired);numl(s,p,"minimumInvestment",s::setMinimumInvestment);numd(s,p,"equityOffered",s::setEquityOffered);str(s,p,"previousFunding",s::setPreviousFunding);str(s,p,"tractionMetrics",s::setTractionMetrics);str(s,p,"customerStatistics",s::setCustomerStatistics);}
void str(Startup s,Map<String,Object> p,String k,java.util.function.Consumer<String> c){if(p.containsKey(k)&&p.get(k)!=null)c.accept(String.valueOf(p.get(k)));} void numl(Startup s,Map<String,Object> p,String k,java.util.function.Consumer<Long> c){if(p.containsKey(k)&&p.get(k)!=null)try{c.accept(Long.valueOf(String.valueOf(p.get(k))));}catch(Exception ignored){}} void numi(Startup s,Map<String,Object> p,String k,java.util.function.Consumer<Integer> c){if(p.containsKey(k)&&p.get(k)!=null)try{c.accept(Integer.valueOf(String.valueOf(p.get(k))));}catch(Exception ignored){}} void numd(Startup s,Map<String,Object> p,String k,java.util.function.Consumer<Double> c){if(p.containsKey(k)&&p.get(k)!=null)try{c.accept(Double.valueOf(String.valueOf(p.get(k))));}catch(Exception ignored){}}
int score(Startup s){int n=0;String[] a={s.getName(),s.getIndustry(),s.getProblem(),s.getSolution(),s.getBusinessModel(),s.getTargetCustomers(),s.getCompetitiveAdvantage(),s.getRevenueModel(),s.getTractionMetrics(),s.getCustomerStatistics()};for(String x:a)if(x!=null&&!x.isBlank())n++;return n*10;}
Startup getStartup(Long id){
    Startup s=startups.findByIdWithFounder(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Startup not found"));
    if(s.getFounder()==null || s.getFounder().getId()==null) throw new ResponseStatusException(HttpStatus.CONFLICT,"This startup has no valid entrepreneur owner. Remove the old record and create the startup again.");
    return s;
}
@Transactional(readOnly = true) @GetMapping("/startups") public List<?> browse(HttpServletRequest r,@RequestParam(required=false) String q,@RequestParam(required=false) String industry,@RequestParam(required=false) String stage,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size){User u=me(r);if(u.getRole()==Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Administrators use the Admin Portal to review startup submissions");String qq=q==null?"":q.trim();String ind=industry==null?"":industry.trim();String stg=stage==null?"":stage.trim();int pageno=Math.max(0,page);int pagesize=size<=0?20:Math.min(100,Math.abs(size));List<Startup> rows;if(u.getRole()==Role.ENTREPRENEUR){List<Startup> own=startups.findByFounderWithFounderOrderByCreatedAtDesc(u);String ql=qq.toLowerCase(Locale.ROOT);rows=own.stream().filter(s->ql.isBlank()||s.getName().toLowerCase(Locale.ROOT).contains(ql)||String.valueOf(s.getProblem()).toLowerCase(Locale.ROOT).contains(ql)||s.getIndustry().toLowerCase(Locale.ROOT).contains(ql)).filter(s->ind.isBlank()||s.getIndustry().equalsIgnoreCase(ind)).filter(s->stg.isBlank()||String.valueOf(s.getFundingStage()).equalsIgnoreCase(stg)).toList();}else{rows=startups.findAll(browseSpec(qq,ind,stg),org.springframework.data.domain.PageRequest.of(pageno,pagesize,org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC,"createdAt"))).getContent();}return rows.stream().filter(s->s.getFounder().getId().equals(u.getId())||privacy.isDiscoverable(u,s.getFounder())).map(s->u.getRole()==Role.ENTREPRENEUR?detail(s.getId(),r):card(s,u)).toList();}
@GetMapping("/startups/{id}") public Map<String,Object> detail(@PathVariable Long id,HttpServletRequest r){User u=me(r);Startup s=getStartup(id);if(!s.getFounder().getId().equals(u.getId())&&!"APPROVED".equals(s.getStatus())&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Startup not available");if(!privacy.canViewProfile(u,s.getFounder()))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Startup not available");Map<String,Object> m=new LinkedHashMap<>(startup(s,u));watch.visit(s,u);if(watch.hidden(s,u))return m;m.put("team",teams.findByStartup(s).stream().map(t->Map.of("id",t.getId(),"name",t.getName(),"role",Objects.toString(t.getRole(),""),"email",Objects.toString(t.getEmail(),""),"bio",Objects.toString(t.getBio(),""))).toList());m.put("updates",updates.findByStartupOrderByCreatedAtDesc(s).stream().map(x->Map.of("id",x.getId(),"content",x.getContent(),"createdAt",x.getCreatedAt())).toList());m.put("milestones",milestones.findByStartupOrderBySortOrderAsc(s).stream().map(x->Map.of("id",x.getId(),"title",x.getTitle(),"completed",x.isCompleted())).toList());m.put("documents",docs.findByStartupSafe(s).stream().filter(d->u.getRole()!=Role.INVESTOR||("PUBLIC".equals(d.getVisibility())&&requests.findByInvestorAndStartup(u,s).filter(x->"ACCEPTED".equals(x.getStatus())).isPresent())).map(x->Map.of("id",x.getId(),"fileName",x.getFileName(),"type",Objects.toString(x.getType(),""),"visibility",x.getVisibility())).toList());return m;}
@Transactional @PostMapping("/startups/{id}/submit") public Map<String,Object> submit(@PathVariable Long id,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ENTREPRENEUR)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Entrepreneur access is required to submit a startup.");Startup s=reviews.lock(id);if(!s.getFounder().getId().equals(u.getId()))throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Not allowed");reviews.submit(s);Startup saved=s;notifyAdmins("New startup submitted for approval: "+s.getName()+" by "+u.getName(),"approval",saved.getId());return startup(saved,u);}
@GetMapping("/investors") public List<?> investors(HttpServletRequest r,@RequestParam(required=false) String q,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size){User viewer=me(r);String qq=q==null?"":q.trim();int pageno=Math.max(0,page);int pagesize=size<=0?20:Math.min(100,Math.abs(size));org.springframework.data.jpa.domain.Specification<User> spec=(root,query,cb)->{List<jakarta.persistence.criteria.Predicate> ps=new ArrayList<>();ps.add(cb.equal(root.get("role"),Role.INVESTOR));ps.add(cb.equal(root.get("accountStatus"),"ACTIVE"));if(!qq.isBlank()){String like="%"+qq+"%";ps.add(cb.or(cb.like(root.get("name"),like),cb.like(root.get("organization"),like),cb.like(root.get("industryPreferences"),like)));}return cb.and(ps.toArray(new jakarta.persistence.criteria.Predicate[0]));};return userRepo.findAll(spec,org.springframework.data.domain.PageRequest.of(pageno,pagesize,org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC,"createdAt"))).getContent().stream().filter(u->privacy.isDiscoverable(viewer,u)).map(u->privacy.investorCard(u,viewer)).toList();}
@GetMapping("/investors/me") public Map<String,Object> myInvestorProfile(HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.INVESTOR&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Investor account required");return buildInvestorProfileMap(u,u);}
@GetMapping("/investors/{id}") public Map<String,Object> investorDetail(@PathVariable Long id,HttpServletRequest r){User viewer=me(r);User u=userRepo.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Investor not found"));if(u.getRole()!=Role.INVESTOR&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Specified user is not an investor");if(!privacy.canViewProfile(viewer,u))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Investor not found");return buildInvestorProfileMap(u,viewer);}
Map<String,Object> buildInvestorProfileMap(User u,User viewer){users.recalculateInvestorProfileCompletion(u);Map<String,Object> m=new LinkedHashMap<>();m.put("id",u.getId());m.put("name",u.getName());m.put("email",u.getEmail());m.put("photoUrl",u.getPhotoUrl()!=null?u.getPhotoUrl():"");m.put("role",u.getRole().name());m.put("designation",u.getDesignation()!=null?u.getDesignation():"");m.put("organization",u.getOrganization()!=null?u.getOrganization():"");m.put("investorType",u.getInvestorType()!=null?u.getInvestorType():"");String loc=u.getLocationPreferences()!=null&&!u.getLocationPreferences().isBlank()?u.getLocationPreferences():(u.getPreferredGeography()!=null?u.getPreferredGeography():"");m.put("location",loc);m.put("oneLiner",u.getOneLiner()!=null?u.getOneLiner():"");m.put("bio",u.getBio()!=null?u.getBio():"");boolean isVerified="VERIFIED".equalsIgnoreCase(u.getVerificationStatus());m.put("isVerified",isVerified);m.put("verificationStatus",u.getVerificationStatus()!=null?u.getVerificationStatus():(isVerified?"VERIFIED":"UNVERIFIED"));m.put("profileCompletion",u.getProfileCompletion()!=null?u.getProfileCompletion():(isVerified?100:0));m.put("missingDetails",u.getMissingDetails()!=null?u.getMissingDetails():"");m.put("verificationDate",u.getVerificationDate());m.put("startupsInvested",u.getStartupsInvestedCount()!=null&&u.getStartupsInvestedCount()>0?u.getStartupsInvestedCount()+"+":(u.getStartupsInvestedCount()!=null?String.valueOf(u.getStartupsInvestedCount()):null));m.put("successfulExits",u.getSuccessfulExitsCount()!=null&&u.getSuccessfulExitsCount()>0?String.valueOf(u.getSuccessfulExitsCount()):null);m.put("yearsExperience",u.getYearsExperience()!=null&&u.getYearsExperience()>0?u.getYearsExperience()+"+":(u.getYearsExperience()!=null?String.valueOf(u.getYearsExperience()):null));m.put("quote",u.getInvestorQuote()!=null?u.getInvestorQuote():"");m.put("acceptingPitches",u.getAcceptingPitches()!=null&&!u.getAcceptingPitches().isBlank()?u.getAcceptingPitches():"YES");m.put("responseSla","Typically responds in 3-5 days");List<String> stages=(u.getStagePreferences()!=null&&!u.getStagePreferences().isBlank())?Arrays.stream(u.getStagePreferences().split("[,/]")).map(String::trim).filter(s->!s.isEmpty()).toList():List.of();m.put("stages",stages);Long minVal=u.getInvestmentMin();Long maxVal=u.getInvestmentMax();m.put("investmentMin",minVal);m.put("investmentMax",maxVal);if(minVal!=null&&maxVal!=null&&maxVal>=minVal&&minVal>0){m.put("investmentRange",formatCurrencyRange(minVal,maxVal));}else{m.put("investmentRange",null);}List<String> sectors=(u.getIndustryPreferences()!=null&&!u.getIndustryPreferences().isBlank())?Arrays.stream(u.getIndustryPreferences().split("[,/]")).map(String::trim).filter(s->!s.isEmpty()).toList():List.of();m.put("sectors",sectors);List<String> geo=(u.getPreferredGeography()!=null&&!u.getPreferredGeography().isBlank())?Arrays.stream(u.getPreferredGeography().split("[,/]")).map(String::trim).filter(s->!s.isEmpty()).toList():List.of();m.put("geography",geo);List<String> bm=(u.getBusinessModels()!=null&&!u.getBusinessModels().isBlank())?Arrays.stream(u.getBusinessModels().split("[,/]")).map(String::trim).filter(s->!s.isEmpty()).toList():List.of();m.put("businessModels",bm);List<String> offer=(u.getWhatIOffer()!=null&&!u.getWhatIOffer().isBlank())?Arrays.stream(u.getWhatIOffer().split("[,/]")).map(String::trim).filter(s->!s.isEmpty()).toList():List.of();m.put("whatIOffer",offer);List<Map<String,Object>> portfolio=new ArrayList<>();if(u.getPortfolioSummary()!=null&&!u.getPortfolioSummary().isBlank()){try{portfolio=new com.fasterxml.jackson.databind.ObjectMapper().readValue(u.getPortfolioSummary(),new com.fasterxml.jackson.core.type.TypeReference<List<Map<String,Object>>>(){});}catch(Exception ignored){}}m.put("portfolio",portfolio);Integer matchScore=null;List<Map<String,Object>> matchCriteria=new ArrayList<>();if(viewer!=null&&viewer.getRole()==Role.ENTREPRENEUR){List<Startup> founderStartups=startups.findByFounderWithFounderOrderByCreatedAtDesc(viewer);if(!founderStartups.isEmpty()){Startup mySt=founderStartups.get(0);boolean sectorMatch=false;if(mySt.getIndustry()!=null&&!mySt.getIndustry().isBlank()&&!sectors.isEmpty()){String ind=mySt.getIndustry().toLowerCase();sectorMatch=sectors.stream().anyMatch(sec->ind.contains(sec.toLowerCase())||sec.toLowerCase().contains(ind));}boolean rangeMatch=false;if(mySt.getFundingRequired()!=null&&minVal!=null&&maxVal!=null){rangeMatch=mySt.getFundingRequired()<=maxVal&&mySt.getFundingRequired()>=minVal;}boolean stageMatch=false;if(mySt.getFundingStage()!=null&&!mySt.getFundingStage().isBlank()&&!stages.isEmpty()){String st=mySt.getFundingStage().toLowerCase();stageMatch=stages.stream().anyMatch(s->st.contains(s.toLowerCase())||s.toLowerCase().contains(st));}boolean geoMatch=false;if(mySt.getLocation()!=null&&!mySt.getLocation().isBlank()&&!geo.isEmpty()){String gl=mySt.getLocation().toLowerCase();geoMatch=geo.stream().anyMatch(g->gl.contains(g.toLowerCase())||g.toLowerCase().contains(gl));}int points=0;if(sectorMatch)points+=30;if(rangeMatch)points+=30;if(stageMatch)points+=25;if(geoMatch)points+=15;matchScore=points;matchCriteria.add(Map.of("label","Sector match","matched",sectorMatch));matchCriteria.add(Map.of("label","Investment range match","matched",rangeMatch));matchCriteria.add(Map.of("label","Startup stage match","matched",stageMatch));matchCriteria.add(Map.of("label","Geography match","matched",geoMatch));}}m.put("matchScore",matchScore);m.put("matchCriteria",matchCriteria);return privacy.redactInvestorProfile(m,u,viewer);}
String formatCurrencyRange(Long min,Long max){return formatInLakhsOrCrores(min)+" \u2013 "+formatInLakhsOrCrores(max);}
String formatInLakhsOrCrores(Long val){if(val==null)return "\u20B90";if(val>=10000000L){double cr=val/10000000.0;return cr==(long)cr?String.format("\u20B9%d Cr",(long)cr):String.format("\u20B9%.1f Cr",cr);}if(val>=100000L){double lk=val/100000.0;return lk==(long)lk?String.format("\u20B9%d L",(long)lk):String.format("\u20B9%.1f L",lk);}return "\u20B9"+val;}
@PostMapping("/startups/{id}/follow")
public Map<String,Object> follow(@PathVariable Long id,HttpServletRequest r){
    return Map.of("following",watch.toggle(id,me(r)));
}
@Transactional @PostMapping("/startups/{id}/interest") public Map<String,Object> interest(@PathVariable Long id,@RequestBody Map<String,Object> p,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.INVESTOR)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Only investors can send investment requests");Startup s=reviews.lock(id);if(!"APPROVED".equalsIgnoreCase(s.getStatus()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Only approved startups can receive investment requests");if(!privacy.canViewProfile(u,s.getFounder()))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Startup not available");Optional<InvestmentRequest> existing=requests.findByInvestorAndStartup(u,s);if(existing.isPresent())return Map.of("success",false,"alreadyRequested",true,"status",existing.get().getStatus(),"message","You have already sent a request for this startup.");InvestmentRequest x=new InvestmentRequest();x.setInvestor(u);x.setStartup(s); if(p.get("investmentAmount")!=null) try{x.setInvestmentAmount(Long.valueOf(String.valueOf(p.get("investmentAmount"))));}catch(Exception ignored){} if(p.get("equityRequested")!=null) try{x.setEquityRequested(Double.valueOf(String.valueOf(p.get("equityRequested"))));}catch(Exception ignored){} x.setMessage(String.valueOf(p.getOrDefault("message","")));if(x.getInvestmentAmount()==null||x.getInvestmentAmount()<=0||x.getEquityRequested()==null||!(x.getEquityRequested()>0&&x.getEquityRequested()<=100)||x.getMessage().length()>2000)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Provide positive terms, equity up to 100% and a note under 2000 characters.");try{requests.saveAndFlush(x);}catch(org.springframework.dao.DataIntegrityViolationException ex){Optional<InvestmentRequest> dup=requests.findByInvestorAndStartup(u,s);if(dup.isPresent())return Map.of("success",false,"alreadyRequested",true,"status",dup.get().getStatus(),"message","You have already sent a request for this startup.");throw ex;}offers.add(x,u);notify(s.getFounder(),u.getName()+" sent an investment interest request for "+s.getName(),"investment-request","requests",x.getId());notify(u,"Investment request sent for "+(watch.hidden(s,u)?"private startup #"+id:s.getName()),"investment-request","requests",x.getId());return Map.of("success",true,"alreadyRequested",false,"id",x.getId());}
@GetMapping("/requests") public List<?> reqs(HttpServletRequest r){User u=me(r);List<InvestmentRequest> xs=u.getRole()==Role.INVESTOR?requests.findByInvestorSafe(u):requests.findByStartupFounderSafe(u);return xs.stream().map(x->{Map<String,Object> m=new LinkedHashMap<>();m.put("id",x.getId());m.put("status",x.getStatus());m.put("message",Objects.toString(x.getMessage(),""));m.put("investmentAmount",x.getInvestmentAmount());m.put("equityRequested",x.getEquityRequested());m.put("terms",offers.terms(x.getId()));m.put("startup",watch.hidden(x.getStartup(),u)?"Private startup #"+x.getStartup().getId():x.getStartup().getName());m.put("startupId",x.getStartup().getId());m.put("investor",x.getInvestor().getName());m.put("investorId",x.getInvestor().getId());m.put("createdAt",x.getCreatedAt());return m;}).toList();}
@Transactional @PostMapping("/requests/{id}/{decision}")
public Map<String,Object> decision(@PathVariable Long id,@PathVariable String decision,@RequestParam(defaultValue="0")long version,HttpServletRequest r){
    User u=me(r);InvestmentRequest x=offers.responding(id,u,version);
    if(!Set.of("accept","reject").contains(decision))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown decision");
    User founder=x.getStartup().getFounder();
    User recipient=u.getId().equals(founder.getId())?x.getInvestor():founder;
    String st=decision.equalsIgnoreCase("accept")?"ACCEPTED":"REJECTED";x.setStatus(st);requests.save(x);if(st.equals("ACCEPTED")){Conversation room=conversations.findByRequest(x).orElseGet(()->conversations.findFirstByInvestorAndFounderOrderByCreatedAtDesc(x.getInvestor(),x.getStartup().getFounder()).orElse(null));if(room==null){room=new Conversation();room.setInvestor(x.getInvestor());room.setFounder(x.getStartup().getFounder());room.setRequest(x);room.setStartup(x.getStartup());conversations.save(room);}else if(room.getRequest()==null){room.setRequest(x);if(room.getStartup()==null)room.setStartup(x.getStartup());conversations.save(room);}notify(recipient,"Your investment request for "+x.getStartup().getName()+" was accepted. Conversation unlocked.","investment-request","messages",room==null?null:room.getId());notify(u,"Investment request accepted. Conversation opened with "+recipient.getName()+" for "+x.getStartup().getName(),"investment-request","requests",x.getId());}else{notify(recipient,"Investment request #"+id+" was declined.","investment-request","requests",x.getId());}return Map.of("status",st);}
@Transactional @PostMapping(value="/documents/upload",consumes=MediaType.MULTIPART_FORM_DATA_VALUE) public Map<String,Object> uploadDocument(@RequestParam Long startupId,@RequestParam String type,@RequestParam(defaultValue="PRIVATE") String visibility,@RequestPart("file") MultipartFile file,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ENTREPRENEUR&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Entrepreneur access is required to upload startup documents.");Startup s=reviews.lock(startupId);reviews.editable(s);s.setStatus("DRAFT");s.setVerificationStatus("INCOMPLETE");if(!s.getFounder().getId().equals(u.getId())&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Only the startup entrepreneur or an administrator can upload documents");if(file==null||file.isEmpty())throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Please choose a PDF file");long size=file.getSize();if(size<100L||size>5L*1024*1024)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"PDF must be between 0.1 KB and 5 MB");String original=Objects.toString(file.getOriginalFilename(),"document.pdf");String lower=original.toLowerCase();if(!lower.endsWith(".pdf"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Only PDF files are allowed");String contentType=Objects.toString(file.getContentType(),"");if(!contentType.isBlank()&&!contentType.equalsIgnoreCase("application/pdf")&&!contentType.equalsIgnoreCase("application/octet-stream"))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Only PDF files are allowed");try{byte[] header=file.getBytes();if(header.length<4||header[0]!='%'||header[1]!='P'||header[2]!='D'||header[3]!='F')throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"The selected file is not a valid PDF");Path dir=Paths.get("uploads",String.valueOf(s.getId()));Files.createDirectories(dir);String safe=original.replaceAll("[^A-Za-z0-9._-]","_");String stored=System.currentTimeMillis()+"_"+safe;Path target=dir.resolve(stored);Files.copy(file.getInputStream(),target,StandardCopyOption.REPLACE_EXISTING);Document d=new Document();d.setStartup(s);d.setUploader(u);d.setFileName(original.substring(0,Math.min(175,original.length())));d.setType(type);d.setVisibility(visibility);d.setFileUrl("/uploads/"+s.getId()+"/"+stored);d.setFileSize(size);docs.save(d);return Map.of("success",true,"id",d.getId(),"fileName",original,"size",size,"fileUrl",d.getFileUrl());}catch(Exception e){throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Could not save file",e);}}
@GetMapping("/documents") public List<?> documents(HttpServletRequest r){User u=me(r);List<Document> ds;if(u.getRole()==Role.ENTREPRENEUR){ds=new ArrayList<>();startups.findByFounderOrderByCreatedAtDesc(u).forEach(s->ds.addAll(docs.findByStartupSafe(s)));}else if(u.getRole()==Role.ADMIN){ds=docs.findAllSafe();}else{Set<Long> connected=conversations.findByInvestorSafe(u).stream().map(x->x.getStartup()).filter(java.util.Objects::nonNull).map(Startup::getId).collect(java.util.stream.Collectors.toSet());ds=connected.isEmpty()?List.of():docs.findByStartupIdInSafe(connected);}return ds.stream().filter(x->u.getRole()!=Role.INVESTOR||("PUBLIC".equalsIgnoreCase(x.getVisibility())&&!watch.hidden(x.getStartup(),u)&&"APPROVED".equals(x.getStartup().getStatus()))).map(x->Map.of("id",x.getId(),"startupId",x.getStartup().getId(),"startupName",x.getStartup().getName(),"fileName",x.getFileName(),"type",Objects.toString(x.getType(),""),"visibility",x.getVisibility(),"fileUrl",Objects.toString(x.getFileUrl(),""),"fileSize",Objects.toString(x.getFileSize(),"0"),"createdAt",x.getCreatedAt())).toList();}
@Transactional @DeleteMapping("/documents/{id}") public Map<String,Object> deleteDocument(@PathVariable Long id,HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ENTREPRENEUR&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Entrepreneur access is required to manage startup documents.");Document d=docs.findByIdSafe(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Document not found"));if(!d.getUploader().getId().equals(u.getId())&&u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Not allowed");Startup s=reviews.lock(d.getStartup().getId());reviews.editable(s);s.setStatus("DRAFT");s.setVerificationStatus("INCOMPLETE");try{if(d.getFileUrl()!=null&&!d.getFileUrl().isBlank())Files.deleteIfExists(Paths.get(d.getFileUrl().replaceFirst("^/", "")));}catch(Exception ignored){}docs.delete(d);return Map.of("success",true);}



    @GetMapping("/notifications")
    public Map<String, Object> notifications(HttpServletRequest r) {
        User u = me(r);

        List<Map<String, Object>> items = notes.findTop50ByUserOrderByCreatedAtDesc(u)
                .stream()
                .map(x -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", x.getId());
                    m.put("text", x.getText());
                    m.put("read", x.isReadFlag());
                    m.put("targetType", x.getTargetType());
                    m.put("targetId", x.getTargetId());
                    m.put("category", x.getCategory().name());
                    m.put("createdAt", x.getCreatedAt());
                    return m;
                })
                .toList();

        return Map.of(
                "unread", notes.countByUserAndReadFlagFalse(u),
                "items", items
        );
    }
@PostMapping("/notifications/{id}/read") public Map<String,Object> read(@PathVariable Long id,HttpServletRequest r){User u=me(r);Notification n=notes.findById(id).orElseThrow();if(!n.getUser().getId().equals(u.getId()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);n.setReadFlag(true);notes.save(n);return Map.of("success",true);}
    @DeleteMapping("/notifications")
    public Map<String, Object> clearNotifications(HttpServletRequest r) {
        User u = me(r);
        long removed = notes.countByUserAndReadFlagFalse(u);
        notes.deleteByUser(u);

        return Map.of(
                "success", true,
                "removed", removed,
                "unread", 0L
        );
    }
void notify(User u,String text){notify(u,text,"general",null,null);}
void notify(User u,String text,String kind){notify(u,text,kind,null,null);}
void notify(User u,String text,String kind,String targetType,Long targetId){notificationService.notify(u,text,kind,targetType,targetId);}
@PostMapping("/saved-searches") public Map<String,Object> saveSearch(@RequestBody Map<String,String> p,HttpServletRequest r){User u=me(r);SavedSearch s=new SavedSearch();s.setUser(u);s.setQuery(p.getOrDefault("query",""));searches.save(s);return Map.of("success",true);}
@GetMapping("/saved-searches") public List<?> savedSearches(HttpServletRequest r){User u=me(r);return searches.findByUserOrderByCreatedAtDesc(u).stream().map(x->Map.of("id",x.getId(),"query",x.getQuery())).toList();}
@PostMapping("/reports") public Map<String,Object> report(@RequestBody Map<String,String> p,HttpServletRequest r){User u=me(r);Report x=new Report();x.setReporter(u);x.setEntityType(p.getOrDefault("entityType","STARTUP"));x.setEntityId(Long.valueOf(p.getOrDefault("entityId","0")));x.setReason(p.getOrDefault("reason",""));reports.save(x);return Map.of("success",true);}
@GetMapping("/dashboard") public Map<String,Object> dashboard(HttpServletRequest r){User u=me(r);return Map.of("role",u.getRole().name());}
int profileScore(User u){int n=0;Object[] a={u.getBio(),u.getPhotoUrl(),u.getOrganization(),u.getWebsite(),u.getLinkedin(),u.getIndustryPreferences(),u.getStagePreferences(),u.getLocationPreferences(),u.getInvestmentStrategy(),u.getInvestmentInterests()};for(Object x:a)if(x!=null&&!String.valueOf(x).isBlank())n++;return n*10;}
@GetMapping("/admin/overview") public Map<String,Object> admin(HttpServletRequest r){User u=me(r);if(u.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN);long founders=userRepo.countByRole(Role.ENTREPRENEUR);long investors=userRepo.countByRole(Role.INVESTOR);long regularUsers=founders+investors;long admins=userRepo.countByRole(Role.ADMIN);long totalFunding=0;Map<String,Object> m=new LinkedHashMap<>();m.put("users",regularUsers+admins);m.put("admins",admins);m.put("startups",startups.count());m.put("pending",startups.countByStatus("PENDING"));m.put("approved",startups.countByStatus("APPROVED"));m.put("rejected",startups.countByStatus("REJECTED"));m.put("investors",investors);m.put("founders",founders);m.put("reports",reports.count());m.put("pitches",requests.count());m.put("fundingVolume",totalFunding);m.put("deals",conversations.count());return m;}
@GetMapping("/admin/startups") public List<?> adminStartups(HttpServletRequest r,@RequestParam(required=false) String status,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size){if(me(r).getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN);int pageno=Math.max(0,page);int pagesize=Math.min(200,Math.max(10,Math.abs(size)));org.springframework.data.domain.Pageable pr=org.springframework.data.domain.PageRequest.of(pageno,pagesize);List<Startup> list=status!=null&&!status.isBlank()&&!status.equalsIgnoreCase("ALL")?startups.findByStatusWithFounderPage(status.toUpperCase(),pr).getContent():startups.findAllWithFounderPage(pr).getContent();return list.stream().map(s->startup(s,me(r))).toList();}
    @Transactional
    @PatchMapping("/admin/startups/{id}")
    public Map<String, Object> moderate(
            @PathVariable Long id,
            @RequestParam String status,
            @RequestParam(required = false) String expectedStatus,
            HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("APPROVED", "REJECTED", "PAUSED", "PENDING").contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid startup status");
        }

        Startup s = startups.findByIdWithFounderForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Startup not found"));
        if (s.getFounder() == null || s.getFounder().getId() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This startup has no valid entrepreneur owner. Remove the old record and create the startup again.");
        }
        if (expectedStatus != null && !expectedStatus.isBlank()
                && !expectedStatus.trim().equalsIgnoreCase(s.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This startup changed since the page loaded. Refresh and try again.");
        }

        String previous = s.getStatus();
        if (normalized.equals(previous)) {
            return Map.of("success", true, "status", normalized, "unchanged", true);
        }

        if (s.getStartupCode() == null || s.getStartupCode().isBlank()) {
            s.setStartupCode(generateStartupCode(s.getName(), s.getFounder().getEmail()));
        }

        reviews.archivePause(s,normalized);s.setStatus(normalized);
        s.setUpdatedAt(Instant.now());
        startups.save(s);
        notify(s.getFounder(), "Your startup " + s.getName() + " is now " + s.getStatus(), "startups", "startups", s.getId());

        AuditLog al = new AuditLog();
        al.setUser(u);
        al.setAction("Startup #" + s.getId() + " changed from " + previous + " to " + normalized);
        al.setEntityType("STARTUP");
        al.setEntityId(s.getId());
        audit.save(al);

        return Map.of(
                "success", true,
                "status", normalized,
                "previousStatus", previous
        );
    }
@GetMapping("/admin/reports") public List<?> adminReports(HttpServletRequest r){if(me(r).getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN);return reports.findByStatusOrderByCreatedAtDesc("OPEN").stream().map(x->Map.of("id",x.getId(),"entityType",x.getEntityType(),"entityId",x.getEntityId(),"reason",x.getReason(),"reporter",x.getReporter().getName())).toList();}
    @GetMapping("/admin/audit")
    public List<?> adminAudit(HttpServletRequest r, @RequestParam(defaultValue="false") boolean cleared, @RequestParam(defaultValue="0") int page) {
        if (me(r).getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }

        return (cleared ? audit.findByClearedTrueOrderByCreatedAtDescIdDesc(org.springframework.data.domain.PageRequest.of(Math.max(0,page),100)) : audit.findTop100ByClearedFalseOrderByCreatedAtDesc())
                .stream()
                .map(x -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", x.getId());
                    m.put("action", x.getAction());
                    m.put("user", x.getUser() != null ? x.getUser().getName() : "Admin");
                    m.put("ip", "127.0.0.1");
                    m.put("time", x.getCreatedAt() != null ? x.getCreatedAt().toString() : "");
                    m.put("entityType", Objects.toString(x.getEntityType(), ""));
                    m.put("entityId", x.getEntityId());
                    m.put("archived", x.isArchived());
                    return m;
                })
                .toList();
    }
/**
 * Clears the entries shown in the Admin dashboard "Recent Audit Actions" panel.
 * The rows are archived, not deleted: the complete audit history stays in the
 * database and remains visible in the Audit Log view. New actions are still
 * recorded normally.
 */
    @DeleteMapping("/admin/audit/recent")
    public Map<String, Object> clearRecentAudit(HttpServletRequest r) {
        User u = me(r);
        if (u.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access required.");
        }

        List<AuditLog> recent = audit.findTop50ByArchivedFalseOrderByCreatedAtDesc();
        int limit = Math.min(RECENT_AUDIT_PANEL_SIZE, recent.size());
        for (int i = 0; i < limit; i++) {
            recent.get(i).setArchived(true);
        }
        audit.saveAll(recent.subList(0, limit));

        return Map.of(
                "success", true,
                "archived", limit
        );
    }
@GetMapping("/admin/users") public List<?> adminUsers(HttpServletRequest r,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="50") int size){User admin=me(r);if(admin.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN);int pageno=Math.max(0,page);int pagesize=Math.min(200,Math.max(10,Math.abs(size)));return userRepo.findByRoleNotInOrderByCreatedAtDesc(java.util.List.of(Role.ADMIN),org.springframework.data.domain.PageRequest.of(pageno,pagesize)).stream().map(u->user(u,admin)).toList();}
@GetMapping("/public/stats") public Map<String,Object> publicStats(){
    // Anonymous aggregates only. No account data or validation content.
    return titleDb.queryForMap("""
      select (select count(*) from startups) startups, (select count(*) from conversations) connections,
        (select count(*) from users where role='STUDENT') students,
        (select count(*) from users where role='INVESTOR') investors,
        (select count(*) from users where role='ENTREPRENEUR') founders,
        (select count(distinct idea) from campus_team where kind='MEMBER') teams,
        (select count(*) from campus_test t join
          (select max(id) last_id from campus_test where project<0 group by project) current_tests
          on t.id=current_tests.last_id where total>=80 and decision in ('SCORED','CLEARED')) validated
      """);

}
}
