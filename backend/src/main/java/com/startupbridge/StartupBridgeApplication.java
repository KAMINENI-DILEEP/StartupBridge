package com.startupbridge;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class StartupBridgeApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(StartupBridgeApplication.class);
        // Refuse a legacy datasource override before Hibernate opens a connection.
        app.addInitializers(context -> {
            var env = context.getEnvironment();
            String url = env.getRequiredProperty("spring.datasource.url");
            if (!url.matches("jdbc:mysql://[A-Za-z0-9._-]+:[0-9]+/startupbridge_evolution[?].*")
                    || env.containsProperty("spring.datasource.hikari.jdbc-url")
                    || env.containsProperty("spring.datasource.jndi-name")
                    || env.containsProperty("spring.jpa.properties.jakarta.persistence.jdbc.url")) {
                throw new IllegalStateException("Remove datasource overrides. Use DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD for startupbridge_evolution.");
            }
        });
        app.run(args);
    }
}