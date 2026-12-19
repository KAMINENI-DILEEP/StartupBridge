package com.startupbridge.repository; import com.startupbridge.entity.*; import org.springframework.data.jpa.repository.JpaRepository; import org.springframework.data.jpa.repository.Query; import java.util.*; public interface TeamMemberRepository extends JpaRepository<TeamMember,Long>{
    List<TeamMember> findByStartup(Startup s);
    long countByStartup(Startup s);
    @Query("SELECT MAX(t.id) FROM TeamMember t WHERE t.startup = :s")
    Long maxIdByStartup(Startup s);
}