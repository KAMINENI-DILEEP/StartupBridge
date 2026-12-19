package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface MessageReactionRepository extends JpaRepository<MessageReaction,Long>{
    List<MessageReaction> findByMessage(Message m);
    List<MessageReaction> findByMessage_IdIn(Collection<Long> ids);
    Optional<MessageReaction> findByMessageAndUserAndEmoji(Message m, User u, String emoji);
    boolean existsByMessageAndUser(Message m, User u);
    void deleteByMessageAndUser(Message m, User u);
    void deleteByMessage(Message m);
}