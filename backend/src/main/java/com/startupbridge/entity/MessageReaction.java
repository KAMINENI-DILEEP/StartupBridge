package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/**
 * Emoji reaction attached to a message. One row per (message, user, emoji)
 * so a user can react with several emojis and toggling is trivial.
 */
@Entity
@Table(name="message_reactions",
       uniqueConstraints=@UniqueConstraint(columnNames={"message_id","user_id","emoji"}))
public class MessageReaction {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) Message message;
    @ManyToOne(optional=false) User user;
    @Column(nullable=false,length=32) String emoji;
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public Message getMessage(){return message;} public User getUser(){return user;}
    public String getEmoji(){return emoji;} public Instant getCreatedAt(){return createdAt;}
    public void setMessage(Message v){message=v;} public void setUser(User v){user=v;} public void setEmoji(String v){emoji=v;}
}