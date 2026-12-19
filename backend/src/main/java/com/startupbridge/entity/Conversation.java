package com.startupbridge.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * A private conversation between an investor and a founder. Any founder &lt;-&gt; investor
 * pair can have exactly one conversation; the investment request and startup are
 * optional context attached when the founder accepts an investment request.
 */
@Entity
@Table(name = "conversations")
public class Conversation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @OneToOne
    InvestmentRequest request;

    @ManyToOne(optional = false)
    User investor;

    @ManyToOne
    Startup startup;

    @ManyToOne
    User founder;

    @Column(length = 30)
    String status = "ACTIVE";

    Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public InvestmentRequest getRequest() { return request; }
    public User getInvestor() { return investor; }
    public Startup getStartup() { return startup; }
    public User getFounder() { return founder; }
    public String getStatus() { return status; }
    public void setRequest(InvestmentRequest v) { request = v; }
    public void setInvestor(User v) { investor = v; }
    public void setStartup(Startup v) { startup = v; }
    public void setFounder(User v) { founder = v; }
    public void setStatus(String v) { status = v; }
}