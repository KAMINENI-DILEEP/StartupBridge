package com.startupbridge.controller;

import com.startupbridge.entity.Role;
import com.startupbridge.repository.*;
import com.startupbridge.service.*;
import java.nio.file.*;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class StartupFileController {
    private final UserService users;
    private final StartupRepository startups;
    private final DocumentRepository docs;
    private final InvestmentRequestRepository requests;
    private final PrivacyService privacy;
    public StartupFileController(UserService users,StartupRepository startups,DocumentRepository docs,
            InvestmentRequestRepository requests,PrivacyService privacy){
        this.users=users;this.startups=startups;this.docs=docs;this.requests=requests;this.privacy=privacy;
    }

    @GetMapping("/uploads/{sid}/{name}")
    ResponseEntity<byte[]> view(@PathVariable long sid,@PathVariable String name,HttpServletRequest request) throws Exception {
        var user=users.byPrincipal(request.getUserPrincipal().getName());
        var startup=startups.findByIdWithFounder(sid).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        var missing=new ResponseStatusException(HttpStatus.NOT_FOUND,"Document unavailable");
        var doc=docs.findByStartupSafe(startup).stream()
            .filter(d->("/uploads/"+sid+"/"+name).equals(d.getFileUrl())).findFirst().orElseThrow(()->missing);
        if(user.getRole()!=Role.ADMIN && !user.getId().equals(startup.getFounder().getId())){
            if(!"PUBLIC".equalsIgnoreCase(doc.getVisibility())||!"APPROVED".equals(startup.getStatus())
                    ||!privacy.canViewProfile(user,startup.getFounder())
                    ||requests.findByInvestorAndStartup(user,startup).filter(r->"ACCEPTED".equals(r.getStatus())).isEmpty())throw missing;
        }
        var dir=Path.of("uploads",String.valueOf(sid)).toAbsolutePath().normalize();
        var file=dir.resolve(name).normalize();
        if(!dir.equals(file.getParent())||!Files.isRegularFile(file,LinkOption.NOFOLLOW_LINKS))throw missing;
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF)
            .header("Content-Disposition","attachment; filename=startup-"+sid+".pdf").body(Files.readAllBytes(file));
    }
}
