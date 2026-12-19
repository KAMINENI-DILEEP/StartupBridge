package com.startupbridge.config;

import com.startupbridge.entity.Role;
import com.startupbridge.service.UserService;
import jakarta.servlet.http.*;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.servlet.*;
import org.springframework.web.servlet.config.annotation.*;

@Configuration
public class StudentGate implements WebMvcConfigurer, HandlerInterceptor {
    private final UserService users;
    private final JdbcTemplate db;
    public StudentGate(@org.springframework.context.annotation.Lazy UserService users,JdbcTemplate db){
        this.users=users; this.db=db;
    }
    public void addInterceptors(InterceptorRegistry registry){
        registry.addInterceptor(this).addPathPatterns("/api/**")
            .excludePathPatterns("/api/public/platform-settings","/api/auth/login","/api/auth/register","/api/auth/logout","/api/auth/recovery/**");
    }
    public boolean preHandle(HttpServletRequest request,HttpServletResponse response,Object handler)throws Exception{
        var principal=request.getUserPrincipal();
        if(principal==null || "OPTIONS".equals(request.getMethod()))return true;
        com.startupbridge.entity.User u;
        var session=request.getSession(false);
        try{
            u=users.byPrincipal(principal.getName());
            if(session==null||!u.getId().equals(session.getAttribute("sbUid"))||!"ACTIVE".equalsIgnoreCase(u.getAccountStatus())||!java.util.Objects.equals(session.getAttribute("sbCredential"),com.startupbridge.controller.PasswordRecoveryController.digest(u.getPasswordHash())))throw new IllegalArgumentException();
        }catch(IllegalArgumentException stale){
            if(session!=null)session.invalidate();
            response.setStatus(401);response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Session expired. Sign in again.\"}");return false;
        }
        String path=request.getServletPath();
        if(path.equals("/api/auth/me")||path.startsWith("/api/auth/email-verification/")||path.startsWith("/api/campus/identity/")||path.startsWith("/api/support/"))return true;
        if(u.getRole()!=Role.STUDENT)return true;
        if("ACTIVE".equalsIgnoreCase(u.getAccountStatus()) && db.queryForObject(
            "select count(*) from student_identity where uid=? and outcome='APPROVED'",Integer.class,u.getId())==1)return true;
        response.setStatus(403);
        response.setContentType("application/json");
        response.getWriter().write("{\"error\":\"Complete student verification before continuing.\"}");
        return false;
    }
}
