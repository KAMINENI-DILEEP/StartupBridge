package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
/** One-way block between two users (blocker blocks blocked). */
@Entity
@Table(name="user_blocks", uniqueConstraints=@UniqueConstraint(columnNames={"blocker_id","blocked_id"}))
public class Block {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
    @ManyToOne(optional=false) User blocker;
    @ManyToOne(optional=false) User blocked;
    Instant createdAt=Instant.now();
    public Long getId(){return id;} public User getBlocker(){return blocker;} public User getBlocked(){return blocked;} public Instant getCreatedAt(){return createdAt;}
    public void setBlocker(User v){blocker=v;} public void setBlocked(User v){blocked=v;}
}