package com.startupbridge.controller;
import com.startupbridge.entity.*;
import com.startupbridge.service.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Map;
@RestController @RequestMapping("/api")
public class PlatformSettingsController {
 private final PlatformAccessService access;
 private final UserService users;
 public PlatformSettingsController(PlatformAccessService access,UserService users){this.access=access;this.users=users;}
 private User admin(HttpServletRequest request){if(request.getUserPrincipal()==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Authentication required.");User user=users.byPrincipal(request.getUserPrincipal().getName());if(user.getRole()!=Role.ADMIN)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Administrator access required.");return user;}
 @GetMapping("/public/platform-settings") public Map<String,Object> publicSettings(){return access.status();}
 @GetMapping("/admin/platform-settings") public Map<String,Object> settings(HttpServletRequest r){admin(r);return access.status();}
 @GetMapping("/admin/platform-settings/history") public Object history(HttpServletRequest r,@RequestParam(defaultValue="0") int page){admin(r);return access.history(page);}
 @PutMapping("/admin/platform-settings") public Map<String,Object> update(@RequestBody PlatformAccessService.Update input,HttpServletRequest r){return access.update(input,admin(r));}
 @PostMapping("/admin/audit/clear") public Map<String,Object> clear(HttpServletRequest r){return Map.of("archived",access.clearAudit(admin(r)),"success",true);}
}
