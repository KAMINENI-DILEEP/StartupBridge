package com.startupbridge.repository;

import com.startupbridge.entity.User;
import com.startupbridge.entity.UserPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface UserPreferenceRepository extends JpaRepository<UserPreference, Long> {
    Optional<UserPreference> findByUser(User user);
    Optional<UserPreference> findByUserId(Long userId);

    @Transactional
    void deleteByUser(User user);
}
