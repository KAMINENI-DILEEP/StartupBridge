package com.startupbridge.controller;

import com.startupbridge.entity.*;
import com.startupbridge.repository.*;
import com.startupbridge.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformSettingsTest {
 @Test void defaultsAndIndependentPermissions(){
  PlatformSettings s=new PlatformSettings();
  for(Role r:Role.values())assertTrue(s.loginAllowed(r));
  assertFalse(s.registrationAllowed(Role.ADMIN));
  s.studentLogin=true;s.entrepreneurLogin=false;s.investorLogin=false;
  assertTrue(s.loginAllowed(Role.STUDENT));assertTrue(s.loginAllowed(Role.ADMIN));assertFalse(s.loginAllowed(Role.INVESTOR));assertTrue(s.registrationAllowed(Role.INVESTOR));
 }
 @Test void updateAndArchiveRequireAdmin(){
  var repo=mock(PlatformSettingsRepository.class);var audit=mock(AuditLogRepository.class);var users=mock(UserService.class);
  var s=new PlatformSettings();when(repo.findById(1L)).thenReturn(Optional.of(s));when(audit.archiveActiveLog()).thenReturn(4);
  var service=new PlatformAccessService(repo,audit);var controller=new PlatformSettingsController(service,users);var request=new MockHttpServletRequest();request.setUserPrincipal(()->"test@example.org");var user=new User();user.setRole(Role.STUDENT);when(users.byPrincipal("test@example.org")).thenReturn(user);
  var off=new PlatformAccessService.Permissions(false,false,false);var on=new PlatformAccessService.Permissions(true,true,true);var update=new PlatformAccessService.Update(false,off,on);
  assertThrows(ResponseStatusException.class,()->controller.update(update,request));assertThrows(ResponseStatusException.class,()->controller.clear(request));verify(repo,never()).save(any());verify(audit,never()).archiveActiveLog();
  user.setRole(Role.ADMIN);controller.update(update,request);assertFalse(service.loginAllowed(Role.STUDENT));assertTrue(service.loginAllowed(Role.ADMIN));assertTrue(service.registrationAllowed(Role.STUDENT));assertEquals(4,controller.clear(request).get("archived"));verify(audit,times(2)).save(any(AuditLog.class));verify(audit,never()).deleteAll();
 }
 @Test void directAuthEndpointsEnforceRolePolicyAndRegistrationCannotBypassLogin(){
  var repo=mock(PlatformSettingsRepository.class);var audit=mock(AuditLogRepository.class);var users=mock(UserService.class);var encoder=new BCryptPasswordEncoder(4);var policy=new PlatformSettings();policy.investorLogin=false;policy.investorRegistration=false;when(repo.findById(1L)).thenReturn(Optional.of(policy));var service=new PlatformAccessService(repo,audit);
  var auth=new AuthController(users,encoder,mock(NotificationService.class));ReflectionTestUtils.setField(auth,"platformAccess",service);var req=new MockHttpServletRequest();var res=new MockHttpServletResponse();var user=new User();user.setRole(Role.INVESTOR);user.setEmail("investor@example.org");user.setPasswordHash(encoder.encode("test-password"));when(users.portalLogin("investor@example.org",Role.INVESTOR)).thenReturn(user);
  assertEquals(403,auth.login(new AuthController.Login("investor@example.org","test-password",Role.INVESTOR),req,res).getStatusCode().value());
  var registration=new AuthController.Register("Test Investor","9876543210","new@example.org","test-password",Role.INVESTOR);
  assertEquals(403,auth.register(registration,req,res).getStatusCode().value());verify(users,never()).register(anyString(),anyString(),anyString(),anyString(),any());
  policy.investorRegistration=true;when(users.register("Test Investor","9876543210","new@example.org","test-password",Role.INVESTOR)).thenReturn(user);
  var result=auth.register(registration,req,res);assertEquals(201,result.getStatusCode().value());assertEquals(false,((java.util.Map<?,?>)result.getBody()).get("authenticated"));assertNull(req.getSession(false));
 }
}
