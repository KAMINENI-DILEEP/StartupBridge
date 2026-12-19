package com.startupbridge.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="users", indexes={
    @Index(name="idx_user_email", columnList="email", unique=true),
    @Index(name="idx_user_mobile", columnList="mobile_number", unique=true)
})
public class User {
    @Id
    @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @Column(name="mobile_number", nullable=false, unique=true, length=15)
    private String mobileNumber;

    @Column(nullable=false, unique=true, length=180)
    private String email;

    @Column(nullable=false, length=120)
    private String name;

    @Column(nullable=false, length=100)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable=false, length=20)
    private Role role;

    @Column(length=500)
    private String bio;

    @Column(columnDefinition="LONGTEXT")
    private String photoUrl;

    @Column(length=150)
    private String organization;

    @Column(length=150)
    private String website;

    @Column(length=150)
    private String linkedin;

    @Column(length=100)
    private String investorType;

    @Column(length=100)
    private String industryPreferences;

    @Column(length=100)
    private String stagePreferences;

    @Column(length=100)
    private String locationPreferences;

    @Column(length=30)
    private String riskPreference;

    @Column(length=500)
    private String investmentStrategy;

    private Long investmentMin;
    private Long investmentMax;

    @Column(length=500)
    private String investmentInterests;

    @Column(length=20)
    private String emailVerified = "NO";

    @Column(length=20)
    private String phoneVerified = "NO";

    @Column(length=20)
    private String identityVerified = "NO";

    @Column(length=20)
    private String companyVerified = "NO";

    // --- Enhanced Investor Profile & Automatic Verification Fields ---
    @Column(length=100)
    private String designation;

    @Column(length=255)
    private String oneLiner;

    @Column(length=150)
    private String preferredGeography;

    @Column(length=200)
    private String businessModels;

    @Column(length=255)
    private String whatIOffer;

    @Column(columnDefinition="TEXT")
    private String portfolioSummary;

    private Integer startupsInvestedCount = 0;
    private Integer successfulExitsCount = 0;
    private Integer yearsExperience = 0;

    @Column(length=300)
    private String investorQuote;

    @Column(length=10)
    private String acceptingPitches = "YES";

    @Column(length=20)
    private String accountStatus = "ACTIVE";

    @Column(length=30)
    private String verificationStatus = "UNVERIFIED";

    private Instant verificationDate;

    private Integer profileCompletion = 0;

    @Column(length=500)
    private String missingDetails;

    private Instant createdAt = Instant.now();

    @Column(name="last_seen")
    private Instant lastSeen;

    // --- Getters & Setters ---
    public Long getId() { return id; }
    public String getMobileNumber() { return mobileNumber; }
    public void setMobileNumber(String mobileNumber) { this.mobileNumber = mobileNumber; }
    public String getEmail() { return email; }
    public void setEmail(String email) { if(!java.util.Objects.equals(this.email,email))this.emailVerified="NO"; this.email = email; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }

    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }

    public String getPhotoUrl() { return photoUrl; }
    public void setPhotoUrl(String photoUrl) { this.photoUrl = photoUrl; }

    public String getOrganization() { return organization; }
    public void setOrganization(String organization) { this.organization = organization; }

    public String getWebsite() { return website; }
    public void setWebsite(String website) { this.website = website; }

    public String getLinkedin() { return linkedin; }
    public void setLinkedin(String linkedin) { this.linkedin = linkedin; }

    public String getInvestorType() { return investorType; }
    public void setInvestorType(String investorType) { this.investorType = investorType; }

    public String getIndustryPreferences() { return industryPreferences; }
    public void setIndustryPreferences(String industryPreferences) { this.industryPreferences = industryPreferences; }

    public String getStagePreferences() { return stagePreferences; }
    public void setStagePreferences(String stagePreferences) { this.stagePreferences = stagePreferences; }

    public String getLocationPreferences() { return locationPreferences; }
    public void setLocationPreferences(String locationPreferences) { this.locationPreferences = locationPreferences; }

    public String getRiskPreference() { return riskPreference; }
    public void setRiskPreference(String riskPreference) { this.riskPreference = riskPreference; }

    public String getInvestmentStrategy() { return investmentStrategy; }
    public void setInvestmentStrategy(String investmentStrategy) { this.investmentStrategy = investmentStrategy; }

    public Long getInvestmentMin() { return investmentMin; }
    public void setInvestmentMin(Long investmentMin) { this.investmentMin = investmentMin; }

    public Long getInvestmentMax() { return investmentMax; }
    public void setInvestmentMax(Long investmentMax) { this.investmentMax = investmentMax; }

    public String getInvestmentInterests() { return investmentInterests; }
    public void setInvestmentInterests(String investmentInterests) { this.investmentInterests = investmentInterests; }

    public String getEmailVerified() { return emailVerified; }
    public void setEmailVerified(String emailVerified) { this.emailVerified = emailVerified; }

    public String getPhoneVerified() { return phoneVerified; }
    public void setPhoneVerified(String phoneVerified) { this.phoneVerified = phoneVerified; }

    public String getIdentityVerified() { return identityVerified; }
    public void setIdentityVerified(String identityVerified) { this.identityVerified = identityVerified; }

    public String getCompanyVerified() { return companyVerified; }
    public void setCompanyVerified(String companyVerified) { this.companyVerified = companyVerified; }

    public String getDesignation() { return designation; }
    public void setDesignation(String designation) { this.designation = designation; }

    public String getOneLiner() { return oneLiner; }
    public void setOneLiner(String oneLiner) { this.oneLiner = oneLiner; }

    public String getPreferredGeography() { return preferredGeography; }
    public void setPreferredGeography(String preferredGeography) { this.preferredGeography = preferredGeography; }

    public String getBusinessModels() { return businessModels; }
    public void setBusinessModels(String businessModels) { this.businessModels = businessModels; }

    public String getWhatIOffer() { return whatIOffer; }
    public void setWhatIOffer(String whatIOffer) { this.whatIOffer = whatIOffer; }

    public String getPortfolioSummary() { return portfolioSummary; }
    public void setPortfolioSummary(String portfolioSummary) { this.portfolioSummary = portfolioSummary; }

    public Integer getStartupsInvestedCount() { return startupsInvestedCount; }
    public void setStartupsInvestedCount(Integer startupsInvestedCount) { this.startupsInvestedCount = startupsInvestedCount; }

    public Integer getSuccessfulExitsCount() { return successfulExitsCount; }
    public void setSuccessfulExitsCount(Integer successfulExitsCount) { this.successfulExitsCount = successfulExitsCount; }

    public Integer getYearsExperience() { return yearsExperience; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }

    public String getInvestorQuote() { return investorQuote; }
    public void setInvestorQuote(String investorQuote) { this.investorQuote = investorQuote; }

    public String getAcceptingPitches() { return acceptingPitches; }
    public void setAcceptingPitches(String acceptingPitches) { this.acceptingPitches = acceptingPitches; }

    public String getVerificationStatus() { return verificationStatus; }
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    public String getAccountStatus() { return accountStatus; }
    public void setAccountStatus(String accountStatus) { this.accountStatus = accountStatus; }

    public Instant getVerificationDate() { return verificationDate; }
    public void setVerificationDate(Instant verificationDate) { this.verificationDate = verificationDate; }

    public Integer getProfileCompletion() { return profileCompletion; }
    public void setProfileCompletion(Integer profileCompletion) { this.profileCompletion = profileCompletion; }

    public String getMissingDetails() { return missingDetails; }
    public void setMissingDetails(String missingDetails) { this.missingDetails = missingDetails; }

    public Instant getCreatedAt() { return createdAt; }

    public Instant getLastSeen() { return lastSeen; }
    public void setLastSeen(Instant lastSeen) { this.lastSeen = lastSeen; }
}
