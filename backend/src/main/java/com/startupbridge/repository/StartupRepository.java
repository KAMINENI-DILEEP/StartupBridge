package com.startupbridge.repository;

import com.startupbridge.entity.Startup;
import com.startupbridge.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface StartupRepository extends JpaRepository<Startup, Long>, JpaSpecificationExecutor<Startup> {

    @Query("SELECT DISTINCT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.status = :status ORDER BY s.createdAt DESC")
    List<Startup> findByStatusWithFounderOrderByCreatedAtDesc(@Param("status") String status);

    @Query("SELECT DISTINCT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.founder = :founder ORDER BY s.createdAt DESC")
    List<Startup> findByFounderWithFounderOrderByCreatedAtDesc(@Param("founder") User founder);

    @Query("SELECT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.id = :id")
    Optional<Startup> findByIdWithFounder(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.id = :id")
    Optional<Startup> findByIdWithFounderForUpdate(@Param("id") Long id);

    /**
     * Admin listing: all statuses, database-side search/filter/pagination.
     * The count query intentionally does not fetch the founder relation.
     */
    @Query(value = "SELECT s FROM Startup s JOIN FETCH s.founder f "
            + "WHERE (:status = 'ALL' OR s.status = :status) "
            + "AND (:verification = 'ALL' OR s.verificationStatus = :verification) "
            + "AND (:q = '' OR LOWER(s.name) LIKE :likeQuery "
            + "OR LOWER(f.name) LIKE :likeQuery "
            + "OR LOWER(COALESCE(s.startupCode, '')) LIKE :likeQuery) "
            + "ORDER BY s.createdAt DESC, s.id DESC",
            countQuery = "SELECT COUNT(s) FROM Startup s JOIN s.founder f "
            + "WHERE (:status = 'ALL' OR s.status = :status) "
            + "AND (:verification = 'ALL' OR s.verificationStatus = :verification) "
            + "AND (:q = '' OR LOWER(s.name) LIKE :likeQuery "
            + "OR LOWER(f.name) LIKE :likeQuery "
            + "OR LOWER(COALESCE(s.startupCode, '')) LIKE :likeQuery)")
    Page<Startup> findAdminPage(@Param("q") String q,
                                @Param("status") String status,
                                @Param("verification") String verification,
                                @Param("likeQuery") String likeQuery,
                                Pageable pageable);

    @Query("SELECT DISTINCT s FROM Startup s LEFT JOIN FETCH s.founder ORDER BY s.createdAt DESC")
    List<Startup> findAllWithFounderOrderByCreatedAtDesc();

    @Query(value = "SELECT DISTINCT s FROM Startup s LEFT JOIN FETCH s.founder ORDER BY s.createdAt DESC",
           countQuery = "SELECT COUNT(s) FROM Startup s")
    org.springframework.data.domain.Page<Startup> findAllWithFounderPage(org.springframework.data.domain.Pageable p);
    @Query(value = "SELECT DISTINCT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.status = :status ORDER BY s.createdAt DESC",
           countQuery = "SELECT COUNT(s) FROM Startup s WHERE s.status = :status")
    org.springframework.data.domain.Page<Startup> findByStatusWithFounderPage(@Param("status") String status, org.springframework.data.domain.Pageable p);

    @Query("SELECT s FROM Startup s LEFT JOIN FETCH s.founder WHERE s.id IN :ids")
    List<Startup> findAllByIdWithFounder(@Param("ids") Collection<Long> ids);

    @Query("SELECT MAX(s.createdAt) FROM Startup s WHERE s.status = 'APPROVED'")
    Instant maxCreatedAtByApproved();

    List<Startup> findByStatusOrderByCreatedAtDesc(String status);
    List<Startup> findByStatusOrderByCreatedAtDesc(String status, Pageable pageable);
    Optional<Startup> findByStartupCode(String startupCode);
    List<Startup> findByFounderOrderByCreatedAtDesc(User founder);
    long countByStatus(String status);

    @Query("SELECT s.status, COUNT(s) FROM Startup s GROUP BY s.status")
    List<Object[]> countByStatusGroup();

    @Query("SELECT s.fundingStage, COUNT(s) FROM Startup s WHERE s.fundingStage IS NOT NULL GROUP BY s.fundingStage")
    List<Object[]> countByFundingStage();

    @Query("SELECT s.industry, COUNT(s) FROM Startup s WHERE s.industry IS NOT NULL GROUP BY s.industry")
    List<Object[]> countByIndustry();
}