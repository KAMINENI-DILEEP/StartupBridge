package com.startupbridge.repository;

import com.startupbridge.entity.AuditLog;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    @EntityGraph(attributePaths = "user")
    List<AuditLog> findTop100ByOrderByCreatedAtDesc();

    List<AuditLog> findTop50ByArchivedFalseOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = "user")
    List<AuditLog> findByEntityTypeOrderByCreatedAtDescIdDesc(String entityType, org.springframework.data.domain.Pageable pageable);
    @EntityGraph(attributePaths = "user")
    List<AuditLog> findTop100ByClearedFalseOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = "user")
    List<AuditLog> findByClearedTrueOrderByCreatedAtDescIdDesc(org.springframework.data.domain.Pageable pageable);
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically=true,flushAutomatically=true)
    @org.springframework.data.jpa.repository.Query("update AuditLog a set a.cleared=true, a.archived=true where a.cleared=false")
    int archiveActiveLog();
}
