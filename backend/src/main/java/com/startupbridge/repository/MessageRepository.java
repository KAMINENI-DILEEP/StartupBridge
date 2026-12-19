package com.startupbridge.repository;

import com.startupbridge.entity.*;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface MessageRepository extends JpaRepository<Message,Long>{
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where r=:room order by m.createdAt asc")
    List<Message> findByRoomSafe(@Param("room") Conversation room);
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where m.id=:id")
    Optional<Message> findByIdSafe(@Param("id") Long id);
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where m.id in :ids")
    List<Message> findByIdsSafe(@Param("ids") Collection<Long> ids);

    /* Newest window of a conversation (desc order; caller reverses for ascending UI). */
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where r=:room order by m.createdAt desc, m.id desc")
    List<Message> findLatestByRoomSafe(@Param("room") Conversation room, Pageable pageable);

    /* Window strictly older than a message id (desc order; caller reverses). */
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where r=:room and m.id < :beforeId order by m.createdAt desc, m.id desc")
    List<Message> findBeforeSafe(@Param("room") Conversation room, @Param("beforeId") long beforeId, Pageable pageable);

    /* Latest row id per room — used to build conversation-list previews without N+1. */
    @Query(value = "select m.room_id, m.id from messages m where m.room_id in (:roomIds) and m.deleted_for_everyone = false and m.id = (select max(m2.id) from messages m2 where m2.room_id = m.room_id and m2.deleted_for_everyone = false)", nativeQuery = true)
    List<Object[]> latestByRooms(@Param("roomIds") Collection<Long> roomIds);

    /* Latest row id per room that is still visible to the requesting user. */
    @Query(value = "select m.room_id, m.id from messages m where m.room_id in (:roomIds) "
            + "and m.deleted_for_everyone = false "
            + "and ((m.sender_id = :userId and m.deleted_for_sender = false) "
            + "or (m.sender_id <> :userId and m.deleted_for_recipient = false)) "
            + "and m.id = (select max(m2.id) from messages m2 where m2.room_id = m.room_id "
            + "and m2.deleted_for_everyone = false "
            + "and ((m2.sender_id = :userId and m2.deleted_for_sender = false) "
            + "or (m2.sender_id <> :userId and m2.deleted_for_recipient = false)))", nativeQuery = true)
    List<Object[]> latestByRoomsForUser(@Param("roomIds") Collection<Long> roomIds, @Param("userId") Long userId);

    /* Unseen incoming message count per room — conversation-list unread badges. */
    @Query(value = "select m.room_id, count(m.id) from messages m where m.room_id in (:roomIds) and m.sender_id <> :userId and m.deleted_for_sender = false and m.deleted_for_recipient = false and m.deleted_for_everyone = false and m.seen = false group by m.room_id", nativeQuery = true)
    List<Object[]> unreadByRooms(@Param("roomIds") Collection<Long> roomIds, @Param("userId") Long userId);

    /* Full-text-ish message search across my conversations (safe LIKE, indexed room column). */
    @Query("select m from Message m join fetch m.room r join fetch m.sender s where r in :rooms and m.deletedForEveryone=false and lower(m.message) like :q order by m.createdAt desc, m.id desc")
    List<Message> searchInRooms(@Param("rooms") Collection<Conversation> rooms, @Param("q") String q, Pageable pageable);

    boolean existsByRoomAndClientMessageId(Conversation room, String clientMessageId);
    Optional<Message> findFirstByRoomAndClientMessageIdOrderByIdAsc(Conversation room, String clientMessageId);

    @Query("select m from Message m join fetch m.room r join fetch m.sender s "
            + "where r=:room and m.deletedForEveryone=false "
            + "and lower(m.message) like :q order by m.createdAt desc, m.id desc")
    List<Message> searchInRoom(@Param("room") Conversation room, @Param("q") String q, Pageable pageable);

    @Query("select m from Message m join fetch m.room r join fetch m.sender s "
            + "where r=:room and m.attachmentName is not null and m.deletedForEveryone=false "
            + "order by m.createdAt desc, m.id desc")
    List<Message> findAttachmentsByRoom(@Param("room") Conversation room, Pageable pageable);

    Optional<Message> findFirstByRoom_IdAndAttachmentUrlEndingWith(Long roomId, String suffix);

    /* Unread incoming messages still visible to the user, used by the read-receipt endpoint. */
    @Query("select m from Message m join fetch m.room r join fetch m.sender s " +
            "where r=:room and m.sender.id <> :userId and m.seen = false " +
            "and m.deletedForEveryone = false " +
            "and ((m.sender.id = :userId and m.deletedForSender = false) " +
            "or (m.sender.id <> :userId and m.deletedForRecipient = false)) " +
            "order by m.createdAt asc, m.id asc")
    List<Message> findUnseenIncomingByRoom(@Param("room") Conversation room, @Param("userId") Long userId);
}