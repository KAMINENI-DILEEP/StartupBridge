package com.startupbridge.repository; import com.startupbridge.entity.Opportunity; import org.springframework.data.domain.Pageable; import org.springframework.data.jpa.repository.JpaRepository; import org.springframework.data.jpa.repository.Query; import org.springframework.data.repository.query.Param; import java.util.*; public interface OpportunityRepository extends JpaRepository<Opportunity,Long>{
    List<Opportunity> findByStatusOrderByDeadlineAsc(String status);
    List<Opportunity> findByStatusOrderByCreatedAtDesc(String status);
    List<Opportunity> findTop12ByOrderByDeadlineAsc();
    List<Opportunity> findByStatusOrderByDeadlineAsc(String status, Pageable pageable);
    @Query("SELECT o FROM Opportunity o WHERE o.status='OPEN' AND (:type = '' OR o.type LIKE %:type%) AND (:q = '' OR o.title LIKE %:q% OR o.provider LIKE %:q% OR o.description LIKE %:q%) ORDER BY o.deadline ASC NULLS LAST")
    List<Opportunity> findOpenFilteredPaginated(@Param("type") String type, @Param("q") String q, Pageable pageable);
    @Query("SELECT o.type, COUNT(o) FROM Opportunity o WHERE o.type IS NOT NULL GROUP BY o.type")
    List<Object[]> countByType();
    @Query("SELECT DISTINCT o.type FROM Opportunity o WHERE o.type IS NOT NULL")
    List<String> findDistinctTypes();
}