package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
public interface ConversationDeletionRepository extends JpaRepository<ConversationDeletion,Long>{
    boolean existsByRoomAndUser(Conversation room, User user);
    void deleteByRoomAndUser(Conversation room, User user);
    void deleteByRoom(Conversation room);

    /**
     * Idempotently hides the room for one participant. The unique key on
     * (room_id, user_id) makes this safe even if two delete requests overlap.
     */
    @Modifying
    @Query(value = "INSERT INTO conversation_deletions (room_id, user_id, created_at) "
            + "VALUES (:roomId, :userId, CURRENT_TIMESTAMP(6)) "
            + "ON DUPLICATE KEY UPDATE id = id", nativeQuery = true)
    int ensureHidden(@Param("roomId") Long roomId, @Param("userId") Long userId);
}
