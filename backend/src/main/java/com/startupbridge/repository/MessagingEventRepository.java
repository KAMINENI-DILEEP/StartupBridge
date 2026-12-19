package com.startupbridge.repository;

import com.startupbridge.entity.MessagingEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface MessagingEventRepository extends JpaRepository<MessagingEvent, Long> {

    @Query("select coalesce(max(e.id), 0) from MessagingEvent e")
    long maxId();

    List<MessagingEvent> findTop200ByIdGreaterThanOrderByIdAsc(Long id);

    @Modifying
    @Query("delete from MessagingEvent e where e.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") Instant cutoff);
}
