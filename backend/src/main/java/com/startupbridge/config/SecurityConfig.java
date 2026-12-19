package com.startupbridge.config;

import com.startupbridge.repository.UserRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService userDetailsService(UserRepository repo) {
        return identifier -> {
            com.startupbridge.entity.User u = repo.findByEmailIgnoreCase(identifier)
                    .orElseGet(() -> repo.findByMobileNumber(identifier)
                            .orElseThrow(() -> new UsernameNotFoundException("Account not found.")));
            return User.withUsername(u.getEmail())
                    .password(u.getPasswordHash())
                    .roles(u.getRole().name())
                    .build();
        };
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, UserRepository repo) throws Exception {
        http
            .addFilterAfter(new org.springframework.web.filter.OncePerRequestFilter() {
                @Override protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request,
                        jakarta.servlet.http.HttpServletResponse response, jakarta.servlet.FilterChain chain)
                        throws jakarta.servlet.ServletException, java.io.IOException {
                    var context=org.springframework.security.core.context.SecurityContextHolder.getContext();
                    var auth=context.getAuthentication();
                    if(auth!=null && auth.isAuthenticated() && auth.getPrincipal() instanceof String name){
                        var user=repo.findByEmailIgnoreCase(name);
                        if(user.isPresent() && auth.getAuthorities().stream().noneMatch(
                                a -> a.getAuthority().equals("ROLE_"+user.get().getRole().name()))){
                            var session=request.getSession(false);
                            if(session!=null)session.invalidate();
                            org.springframework.security.core.context.SecurityContextHolder.clearContext();
                            response.setStatus(401);
                            response.setContentType("application/json");
                            response.getWriter().write("{\"error\":\"Your account role changed. Sign in again.\"}");
                            return;
                        }
                    }
                    chain.doFilter(request,response);
                }
            }, org.springframework.security.web.context.SecurityContextHolderFilter.class)
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .formLogin(form -> form.disable())
            .httpBasic(basic -> basic.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/uploads/messages/**").denyAll()
                .requestMatchers("/api/admin/platform-settings", "/api/admin/audit/clear").hasRole("ADMIN")
                .requestMatchers("/api/auth/email-verification/**").authenticated()
                .requestMatchers(
                    "/",
                    "/index.html",
                    "/*.js",
                    "/*.css",
                    "/*.svg",
                    "/*.png",
                    "/*.ico",
                    "/assets/**",

                    "/api/auth/**",
                    "/api/public/**",
                    "/api/support/public",
                    "/actuator/health"
                ).permitAll()
                .requestMatchers("/api/campus/**","/api/notifications/**","/api/support/**","/api/preferences/**","/api/ai/**").authenticated()
                .requestMatchers("/api/**").hasAnyRole("ADMIN","INVESTOR","ENTREPRENEUR")
                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex.defaultAuthenticationEntryPointFor(
                (request, response, authException) -> {
                    response.setStatus(jakarta.servlet.http.HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType("application/json");
                    response.setCharacterEncoding("UTF-8");
                    response.getWriter().write("{\"error\":\"Authentication required.\"}");
                },
                PathPatternRequestMatcher.withDefaults().matcher("/api/**")
            ));
        http.logout(logout -> logout
            .logoutUrl("/api/auth/logout")
            .logoutSuccessHandler((request, response, authentication) -> response.setStatus(204))
            .permitAll()
        );

        return http.build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(
            "http://localhost:*",
            "http://127.0.0.1:*"
        ));
        config.setAllowedMethods(List.of(
            "GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"
        ));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
