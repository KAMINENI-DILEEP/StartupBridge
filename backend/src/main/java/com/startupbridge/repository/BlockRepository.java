package com.startupbridge.repository;
import com.startupbridge.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface BlockRepository extends JpaRepository<Block,Long>{
    boolean existsByBlockerAndBlocked(User blocker, User blocked);
    Optional<Block> findByBlockerAndBlocked(User blocker, User blocked);
    List<Block> findByBlocker(User blocker);
    List<Block> findByBlocked(User blocked);
    void deleteByBlockerAndBlocked(User blocker, User blocked);
}