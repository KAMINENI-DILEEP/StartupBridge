package com.startupbridge.repository;

import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface DocumentRepository extends JpaRepository<Document,Long>{
    @Query("select d from Document d join fetch d.startup s join fetch s.founder f join fetch d.uploader u where s=:startup order by d.createdAt desc")
    List<Document> findByStartupSafe(@Param("startup") Startup startup);
    @Query("select d from Document d join fetch d.startup s join fetch s.founder f join fetch d.uploader u where d.id=:id")
    Optional<Document> findByIdSafe(@Param("id") Long id);
    @Query("SELECT MAX(d.id) FROM Document d WHERE d.startup = :startup")
    Long maxIdByStartup(@Param("startup") Startup startup);
    @Query("SELECT COUNT(d) FROM Document d WHERE d.startup = :startup")
    long countByStartup(Startup startup);
    @Query("SELECT COUNT(d) FROM Document d WHERE d.startup = :startup AND d.type LIKE '%financial%'")
    long countFinancialByStartup(@Param("startup") Startup startup);
    @Query("SELECT DISTINCT d FROM Document d LEFT JOIN FETCH d.startup s LEFT JOIN FETCH s.founder WHERE d.startup.status = 'APPROVED'")
    List<Document> findAllSafe();
    @Query("SELECT DISTINCT d FROM Document d LEFT JOIN FETCH d.startup s LEFT JOIN FETCH s.founder WHERE d.startup.id IN :ids")
    List<Document> findByStartupIdInSafe(@Param("ids") Collection<Long> ids);
}
