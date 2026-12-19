package com.startupbridge.repository;

import com.startupbridge.entity.SupportMessage;
import com.startupbridge.entity.SupportTicket;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportMessageRepository extends JpaRepository<SupportMessage, Long> {

    List<SupportMessage> findByTicketOrderByCreatedAtAsc(SupportTicket ticket);
}
