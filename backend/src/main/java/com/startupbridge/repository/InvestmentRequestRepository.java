package com.startupbridge.repository;

import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface InvestmentRequestRepository extends JpaRepository<InvestmentRequest,Long>{
    @Query("select r from InvestmentRequest r join fetch r.investor i join fetch r.startup s join fetch s.founder f where i=:investor order by r.createdAt desc")
    List<InvestmentRequest> findByInvestorSafe(@Param("investor") User investor);
    @Query("select r from InvestmentRequest r join fetch r.investor i join fetch r.startup s join fetch s.founder f where f=:founder order by r.createdAt desc")
    List<InvestmentRequest> findByStartupFounderSafe(@Param("founder") User founder);
    @Query("select r from InvestmentRequest r join fetch r.investor i join fetch r.startup s join fetch s.founder f where r.id=:id")
    Optional<InvestmentRequest> findByIdSafe(@Param("id") Long id);
    @Query("select r from InvestmentRequest r join fetch r.investor i join fetch r.startup s join fetch s.founder f order by r.createdAt desc")
    List<InvestmentRequest> findAllSafe();
    Optional<InvestmentRequest> findByInvestorAndStartup(User investor, Startup startup);
    List<InvestmentRequest> findByStartup(Startup startup);
    long countByInvestor(User investor);
    long countByStatus(String status);
    @Query("SELECT r.status, COUNT(r) FROM InvestmentRequest r WHERE r.status IS NOT NULL GROUP BY r.status")
    List<Object[]> countByStatusGroup();
    @Query("SELECT DISTINCT r.startup.founder.id, r.investor.id FROM InvestmentRequest r WHERE r.startup.founder IS NOT NULL AND r.investor IS NOT NULL")
    List<Object[]> connectedFounderInvestorPairs();
    @Query("SELECT r.startup.founder.id, COUNT(r) FROM InvestmentRequest r WHERE r.startup.founder IS NOT NULL AND r.investor IS NOT NULL AND r.status = 'ACCEPTED' GROUP BY r.startup.founder.id")
    List<Object[]> acceptedCountByFounder();
    @Query("SELECT r.investor.id, COUNT(r) FROM InvestmentRequest r WHERE r.investor IS NOT NULL AND r.startup.founder IS NOT NULL AND r.status = 'ACCEPTED' GROUP BY r.investor.id")
    List<Object[]> acceptedCountByInvestor();
    @Query("SELECT COUNT(r) > 0 FROM InvestmentRequest r WHERE r.investor=:investor AND r.startup.founder=:founder AND r.status='ACCEPTED'")
    boolean existsAcceptedBetween(@Param("investor") User investor, @Param("founder") User founder);

    @Query("SELECT COUNT(r) > 0 FROM InvestmentRequest r WHERE (r.investor.id = :a AND r.startup.founder.id = :b) OR (r.investor.id = :b AND r.startup.founder.id = :a)")
    boolean existsBetween(@Param("a") Long a, @Param("b") Long b);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from InvestmentRequest r join fetch r.investor join fetch r.startup s join fetch s.founder where r.id=:id")
    Optional<InvestmentRequest> lockOffer(@Param("id") Long id);
}
