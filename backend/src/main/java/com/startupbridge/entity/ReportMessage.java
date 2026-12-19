package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/** User-submitted report against a message; tracked until an admin resolves it. */
@Entity
@Table(name="message_reports", indexes=@Index(name="idx_msg_report_status", columnList="status,created_at"))
public class ReportMessage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) Message message;
    @ManyToOne(optional=false) User reporter;
    @Column(length=500) String reason;
    @Column(length=20) String status="OPEN";
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public Message getMessage(){return message;} public User getReporter(){return reporter;}
    public String getReason(){return reason;} public String getStatus(){return status;} public Instant getCreatedAt(){return createdAt;}
    public void setMessage(Message v){message=v;} public void setReporter(User v){reporter=v;} public void setReason(String v){reason=v;} public void setStatus(String v){status=v;}
}