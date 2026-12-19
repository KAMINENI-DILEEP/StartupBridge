package com.startupbridge.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name="ai_chat_messages", indexes={
        @Index(name="idx_ai_chat_user_conversation", columnList="user_id,conversation_id,created_at")
})
public class AiChatMessage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="user_id", nullable=false)
    private User user;
    @Column(name="conversation_id", nullable=false, length=80)
    private String conversationId;
    @Column(nullable=false, length=20)
    private String role;
    @Lob @Column(nullable=false, columnDefinition="LONGTEXT")
    private String content;
    @Lob @Column(columnDefinition="LONGTEXT")
    private String structuredData;
    @Column(nullable=false)
    private Instant createdAt = Instant.now();

    public Long getId(){return id;}
    public User getUser(){return user;}
    public void setUser(User v){user=v;}
    public String getConversationId(){return conversationId;}
    public void setConversationId(String v){conversationId=v;}
    public String getRole(){return role;}
    public void setRole(String v){role=v;}
    public String getContent(){return content;}
    public void setContent(String v){content=v;}
    public String getStructuredData(){return structuredData;}
    public void setStructuredData(String v){structuredData=v;}
    public Instant getCreatedAt(){return createdAt;}
}
