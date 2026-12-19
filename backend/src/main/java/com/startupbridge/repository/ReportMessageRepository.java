package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface ReportMessageRepository extends JpaRepository<ReportMessage,Long>{
    List<ReportMessage> findTop100ByStatusOrderByCreatedAtDesc(String status);
    List<ReportMessage> findByMessage(Message m);
    boolean existsByMessageAndReporter(Message m, User u);
    void deleteByMessage(Message m);
}