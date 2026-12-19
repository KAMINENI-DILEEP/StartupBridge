package com.startupbridge.controller;

import com.startupbridge.entity.User;
import com.startupbridge.service.NotificationService;
import com.startupbridge.service.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PasswordChangeTest {
    @Test void requiresRecentAuthenticationAndMatchingPasswords() {
        UserService users = mock(UserService.class);
        NotificationService notifications = mock(NotificationService.class);
        var encoder = new BCryptPasswordEncoder(4);
        var controller = new AuthController(users, encoder, notifications);
        var user = new User();
        String before = encoder.encode("current-password");
        user.setPasswordHash(before);
        var request = new MockHttpServletRequest();
        request.setUserPrincipal(() -> "test@example.org");
        request.getSession(true);
        when(users.byPrincipal("test@example.org")).thenReturn(user);
        assertEquals(HttpStatus.FORBIDDEN, controller.password(new AuthController.PasswordChange("new-password", "new-password"), request).getStatusCode());
        request.getSession().setAttribute("sbAuthenticatedAt",System.currentTimeMillis());
        assertEquals(HttpStatus.BAD_REQUEST, controller.password(new AuthController.PasswordChange("new-password", "wrong-password"), request).getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, controller.password(new AuthController.PasswordChange(null, "new-password"), request).getStatusCode());
        assertEquals(before, user.getPasswordHash());
        verify(users, never()).save(user);
        assertEquals(HttpStatus.OK, controller.password(new AuthController.PasswordChange("new-password", "new-password"), request).getStatusCode());
        assertTrue(encoder.matches("new-password", user.getPasswordHash()));
        assertNotNull(request.getSession().getAttribute("sbCredential"));
        verify(users).save(user);
    }
}
