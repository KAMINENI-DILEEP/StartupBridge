package com.startupbridge.repository;

import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface ConversationRepository extends JpaRepository<Conversation,Long>{
    @Query("select distinct c from Conversation c left join fetch c.investor i left join fetch c.startup s left join fetch c.founder f where i=:user order by c.createdAt desc")
    List<Conversation> findByInvestorSafe(@Param("user") User user);
    @Query("select distinct c from Conversation c left join fetch c.investor i left join fetch c.startup s left join fetch c.founder f where f=:user order by c.createdAt desc")
    List<Conversation> findByFounderSafe(@Param("user") User user);
    @Query("select c from Conversation c left join fetch c.investor i left join fetch c.startup s left join fetch c.founder f where c.id=:id")
    Optional<Conversation> findByIdSafe(@Param("id") Long id);
    Optional<Conversation> findByRequest(InvestmentRequest request);
    List<Conversation> findByStartup(Startup startup);
    Optional<Conversation> findFirstByInvestorAndFounderOrderByCreatedAtDesc(User investor, User founder);

    @Query("SELECT COUNT(c) > 0 FROM Conversation c WHERE (c.investor.id = :a AND c.founder.id = :b) OR (c.investor.id = :b AND c.founder.id = :a)")
    boolean existsBetween(@Param("a") Long a, @Param("b") Long b);

    /**
     * Atomically creates the single investor/founder conversation if it does
     * not exist. The unique key {@code uq_conversation_pair} is the final
     * guard, so two simultaneous "Message" clicks cannot create duplicates.
     */
    @Modifying
    @Query(value = "INSERT INTO conversations (investor_id, founder_id, status, created_at) "
            + "VALUES (:investorId, :founderId, 'ACTIVE', CURRENT_TIMESTAMP(6)) "
            + "ON DUPLICATE KEY UPDATE id = id", nativeQuery = true)
    int ensurePair(@Param("investorId") Long investorId, @Param("founderId") Long founderId);

    /**
     * Locking read used after {@link #ensurePair}. A plain SELECT would keep
     * the transaction's pre-insert REPEATABLE READ snapshot and could miss the
     * row committed by a simultaneous request, so this must be FOR UPDATE.
     */
    @Query(value = "SELECT * FROM conversations WHERE investor_id = :investorId "
            + "AND founder_id = :founderId LIMIT 1 FOR UPDATE", nativeQuery = true)
    Optional<Conversation> findPairForUpdate(@Param("investorId") Long investorId, @Param("founderId") Long founderId);
}