package com.startupbridge.repository;

import com.startupbridge.entity.AiChatMessage;
import com.startupbridge.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AiChatMessageRepository extends JpaRepository<AiChatMessage,Long> {
    List<AiChatMessage> findTop30ByUserAndConversationIdOrderByCreatedAtDesc(User user, String conversationId);
    List<AiChatMessage> findByUserAndConversationIdOrderByCreatedAtAsc(User user, String conversationId);
    void deleteByUserAndConversationId(User user, String conversationId);
}
