package com.startupbridge.entity;
import jakarta.persistence.*; import java.time.Instant;
@Entity @Table(name="messages")
public class Message {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 @ManyToOne(optional=false) Conversation room;
 @ManyToOne(optional=false) User sender;
 @Column(nullable=false,length=3000) String message;
 @Column(nullable=false,columnDefinition="boolean default false") boolean deletedForSender=false;
 @Column(nullable=false,columnDefinition="boolean default false") boolean deletedForRecipient=false;
 @Column(nullable=false,columnDefinition="boolean default false") boolean deletedForEveryone=false;
 @Column(nullable=false,columnDefinition="boolean default false") boolean delivered=false;
 @Column(nullable=false,columnDefinition="boolean default false") boolean seen=false;
 @Column(length=255) String attachmentName;
 @Column(length=500) String attachmentUrl;
 @Column(length=100) String attachmentType;
 Long attachmentSize;
 /* Idempotency + modern features */
 @Column(length=80) String clientMessageId;
 Long replyTo;
 @Column(length=20) String type="TEXT";
 @Column(columnDefinition="LONGTEXT") String payload;
 @Column(nullable=false,columnDefinition="boolean default false") boolean edited=false;
 Instant createdAt=Instant.now();
 Instant readAt;
 public Long getId(){return id;} public Conversation getRoom(){return room;} public User getSender(){return sender;} public String getMessage(){return message;} public Instant getCreatedAt(){return createdAt;} public Instant getReadAt(){return readAt;} public void setReadAt(Instant v){readAt=v;}
 public String getAttachmentName(){return attachmentName;} public String getAttachmentUrl(){return attachmentUrl;} public String getAttachmentType(){return attachmentType;} public Long getAttachmentSize(){return attachmentSize;}
 public boolean isDeletedForSender(){return deletedForSender;} public boolean isDeletedForRecipient(){return deletedForRecipient;} public boolean isDeletedForEveryone(){return deletedForEveryone;} public boolean isDelivered(){return delivered;} public boolean isSeen(){return seen;}
 public void setRoom(Conversation v){room=v;} public void setSender(User v){sender=v;} public void setMessage(String v){message=v;}
 public void setAttachmentName(String v){attachmentName=v;} public void setAttachmentUrl(String v){attachmentUrl=v;} public void setAttachmentType(String v){attachmentType=v;} public void setAttachmentSize(Long v){attachmentSize=v;}
 public void setDeletedForSender(boolean v){deletedForSender=v;} public void setDeletedForRecipient(boolean v){deletedForRecipient=v;} public void setDeletedForEveryone(boolean v){deletedForEveryone=v;} public void setDelivered(boolean v){delivered=v;} public void setSeen(boolean v){seen=v;}
 public String getClientMessageId(){return clientMessageId;} public void setClientMessageId(String v){clientMessageId=v;}
 public Long getReplyTo(){return replyTo;} public void setReplyTo(Long v){replyTo=v;}
 public String getType(){return type;} public void setType(String v){type=v;}
 public String getPayload(){return payload;} public void setPayload(String v){payload=v;}
 public boolean isEdited(){return edited;} public void setEdited(boolean v){edited=v;}
}