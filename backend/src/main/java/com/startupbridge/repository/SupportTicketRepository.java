package com.startupbridge.repository;

import com.startupbridge.entity.SupportTicket;
import com.startupbridge.entity.User;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths={"user","resolvedBy"})
    Optional<SupportTicket> findByTicketNumber(String ticketNumber);

    List<SupportTicket> findByUserOrderByUpdatedAtDesc(User user);

    List<SupportTicket> findByUserOrderByUpdatedAtDesc(User user, Pageable pageable);

    long countByAdminReadFalse();

    long countByStatus(String status);

    /**
     * Single-query inbox load: fetches the ticket owner eagerly to avoid
     * N+1 lazy loads when building summaries. Filtering stays in Java.
     */
    @Query("SELECT DISTINCT t FROM SupportTicket t LEFT JOIN FETCH t.user ORDER BY t.updatedAt DESC")
    List<SupportTicket> findAllWithUserOrderByUpdatedAtDesc();

    /** One grouped query replacing six per-status count queries. */
    @Query("SELECT t.status AS status, COUNT(t) AS n FROM SupportTicket t GROUP BY t.status")
    List<Object[]> countGroupedByStatus();
}
