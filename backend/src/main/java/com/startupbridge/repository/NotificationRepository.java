package com.startupbridge.repository;

import com.startupbridge.entity.Notification;
import com.startupbridge.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    List<Notification> findTop50ByUserOrderByCreatedAtDesc(User u);

    long countByUserAndReadFlagFalse(User u);

    @Transactional
    void deleteByUser(User u);
}
