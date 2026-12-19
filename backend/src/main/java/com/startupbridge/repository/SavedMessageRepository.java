package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface SavedMessageRepository extends JpaRepository<SavedMessage,Long>{
    Optional<SavedMessage> findByUserAndMessage(User u, Message m);
    boolean existsByUserAndMessage(User u, Message m);
    List<SavedMessage> findTop200ByUserOrderByCreatedAtDesc(User u);
    List<SavedMessage> findByUserAndMessage_IdIn(User u, Collection<Long> ids);
    void deleteByMessage(Message m);
}