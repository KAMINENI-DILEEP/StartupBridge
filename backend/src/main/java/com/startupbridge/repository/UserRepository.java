package com.startupbridge.repository; import com.startupbridge.entity.*; import org.springframework.data.domain.Pageable; import org.springframework.data.jpa.repository.JpaRepository; import org.springframework.data.jpa.repository.JpaSpecificationExecutor; import org.springframework.data.jpa.repository.Query; import org.springframework.data.repository.query.Param; import java.time.Instant; import java.util.*; public interface UserRepository extends JpaRepository<User,Long>, JpaSpecificationExecutor<User>{
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByMobileNumber(String mobileNumber);
    boolean existsByMobileNumber(String mobileNumber);
    long countByRole(Role role);
    List<User> findByRole(Role role);
    List<User> findByRole(Role role, Pageable pageable);
    List<User> findByRoleNotInOrderByCreatedAtDesc(Collection<Role> roles, Pageable pageable);
    @Query("SELECT MAX(u.createdAt) FROM User u WHERE u.role = :role")
    Instant maxCreatedByRole(@Param("role") Role role);
}