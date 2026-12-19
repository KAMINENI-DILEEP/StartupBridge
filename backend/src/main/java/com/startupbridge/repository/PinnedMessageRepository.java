package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface PinnedMessageRepository extends JpaRepository<PinnedMessage,Long>{
    Optional<PinnedMessage> findByUserAndMessage(User u, Message m);
    boolean existsByUserAndMessage(User u, Message m);
    List<PinnedMessage> findByUserAndMessage_Room(User u, Conversation room);
    List<PinnedMessage> findByUserAndMessage_IdIn(User u, Collection<Long> ids);
    void deleteByMessage(Message m);
}