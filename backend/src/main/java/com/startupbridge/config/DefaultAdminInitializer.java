package com.startupbridge.config;

import com.startupbridge.entity.Role;
import com.startupbridge.entity.User;
import com.startupbridge.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Configuration
public class DefaultAdminInitializer {

    private static final Logger log = LoggerFactory.getLogger(DefaultAdminInitializer.class);

    private final TransactionTemplate tx;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminMobile;

    public DefaultAdminInitializer(
            PlatformTransactionManager ptm,
            @Value("${ADMIN_EMAIL:}") String adminEmail,
            @Value("${ADMIN_PASSWORD:}") String adminPassword,
            @Value("${ADMIN_MOBILE:}") String adminMobile
    ) {
        this.tx = new TransactionTemplate(ptm);
        this.adminEmail = adminEmail == null ? "" : adminEmail.trim().toLowerCase();
        this.adminPassword = adminPassword == null ? "" : adminPassword;
        this.adminMobile = adminMobile == null ? "" : adminMobile.trim();
    }

    @Bean
    CommandLineRunner createDefaultAdmin(UserRepository repo, PasswordEncoder encoder) {
        return args -> {
            if (adminEmail.isBlank() || adminPassword.isBlank() || adminMobile.isBlank()) {
                log.info("Admin bootstrap skipped: set ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_MOBILE to create the first administrator.");
                return;
            }
            try {
                tx.executeWithoutResult(status -> ensureAdmin(repo, encoder));
            } catch (Exception e) {
                log.error("Admin bootstrap failed: {}", e.getMessage(), e);
            }
        };
    }

    private void ensureAdmin(UserRepository repo, PasswordEncoder encoder) {
        if (repo.findByEmailIgnoreCase(adminEmail).isEmpty()) {
            User u = new User();
            u.setName("StartupBridge Admin");
            u.setEmail(adminEmail);
            u.setMobileNumber(adminMobile);
            u.setPasswordHash(encoder.encode(adminPassword));
            u.setRole(Role.ADMIN);
            u.setEmailVerified("NO");
            u.setIdentityVerified("YES");
            u.setCompanyVerified("YES");
            repo.save(u);
            log.info("Admin account created: {}", adminEmail);
        } else {
            repo.findByEmailIgnoreCase(adminEmail).ifPresent(u -> {
                if (u.getMobileNumber() == null || u.getMobileNumber().isBlank()) {
                    u.setMobileNumber(adminMobile);
                    repo.save(u);
                    log.info("Backfilled admin mobile number for {}.", adminEmail);
                }
            });
            log.info("Admin account already exists: {}", adminEmail);
        }
    }
}
