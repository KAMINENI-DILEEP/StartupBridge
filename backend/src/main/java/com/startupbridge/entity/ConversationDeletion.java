package com.startupbridge.entity;
import jakarta.persistence.*;
import java.time.Instant;
@Entity
@Table(name="conversation_deletions", uniqueConstraints=@UniqueConstraint(columnNames={"room_id","user_id"}))
public class ConversationDeletion {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) Conversation room;
    @ManyToOne(optional=false) User user;
    Instant createdAt=Instant.now();
    public Long getId(){return id;}
    public Conversation getRoom(){return room;}
    public User getUser(){return user;}
    public Instant getCreatedAt(){return createdAt;}
    public void setRoom(Conversation v){room=v;}
    public void setUser(User v){user=v;}
}
