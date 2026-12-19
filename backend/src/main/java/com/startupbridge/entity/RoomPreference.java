package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/**
 * Per-relationship preferences: mute notifications, archive the conversation,
 * and pin the conversation at the top of the list. One row per (room, user).
 */
@Entity
@Table(name="room_preferences", uniqueConstraints=@UniqueConstraint(columnNames={"room_id","user_id"}))
public class RoomPreference {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) Conversation room;
    @ManyToOne(optional=false) User user;
    @Column(nullable=false,columnDefinition="boolean default false") boolean muted=false;
    @Column(nullable=false,columnDefinition="boolean default false") boolean archived=false;
    @Column(nullable=false,columnDefinition="boolean default false") boolean pinned=false;
    @Column(nullable=false,columnDefinition="boolean default false") boolean readReceiptsDisabled=false;
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public Conversation getRoom(){return room;} public User getUser(){return user;}
    public boolean isMuted(){return muted;} public boolean isArchived(){return archived;} public boolean isPinned(){return pinned;}
    public boolean isReadReceiptsDisabled(){return readReceiptsDisabled;}
    public void setRoom(Conversation v){room=v;} public void setUser(User v){user=v;}
    public void setMuted(boolean v){muted=v;} public void setArchived(boolean v){archived=v;} public void setPinned(boolean v){pinned=v;}
    public void setReadReceiptsDisabled(boolean v){readReceiptsDisabled=v;}
}