package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/** A message pinned by a user (per-user pin in a conversation). */
@Entity
@Table(name="pinned_messages", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","message_id"}))
public class PinnedMessage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) User user;
    @ManyToOne(optional=false) Message message;
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public User getUser(){return user;} public Message getMessage(){return message;} public Instant getCreatedAt(){return createdAt;}
    public void setUser(User v){user=v;} public void setMessage(Message v){message=v;}
}