package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/** A message bookmarked (saved) by a user, shown in the Saved screen. */
@Entity
@Table(name="saved_messages", uniqueConstraints=@UniqueConstraint(columnNames={"user_id","message_id"}))
public class SavedMessage {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) User user;
    @ManyToOne(optional=false) Message message;
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public User getUser(){return user;} public Message getMessage(){return message;} public Instant getCreatedAt(){return createdAt;}
    public void setUser(User v){user=v;} public void setMessage(Message v){message=v;}
}