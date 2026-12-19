package com.startupbridge.controller;
import com.startupbridge.entity.User; import com.startupbridge.service.*; import jakarta.servlet.http.HttpServletRequest; import org.springframework.web.bind.annotation.*; import org.springframework.http.HttpStatus; import org.springframework.web.server.ResponseStatusException; import java.util.*;
@RestController @RequestMapping("/api/search") public class SearchController {
final UserService users; final AISearchExtractionService aiSearch;
public SearchController(UserService u,AISearchExtractionService s){users=u;aiSearch=s;}
void auth(HttpServletRequest r){if(r.getUserPrincipal()==null||users.byPrincipal(r.getUserPrincipal().getName())==null)throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Authentication required");}
@GetMapping public Map<String,Object> search(@RequestParam String q,@RequestParam(defaultValue="10") int limit,HttpServletRequest r){auth(r);User viewer=users.byPrincipal(r.getUserPrincipal().getName());return aiSearch.search(q,Math.min(50,Math.max(1,limit)),viewer);}
@GetMapping("/parse") public Map<String,Object> parse(@RequestParam String q,HttpServletRequest r){auth(r);var sq=aiSearch.extract(q);return Map.of("industry",Objects.toString(sq.industry(),""),"stage",Objects.toString(sq.stage(),""),"country",Objects.toString(sq.country(),""),"city",Objects.toString(sq.city(),""),"minAmount",Objects.toString(sq.minAmount(),""),"maxAmount",Objects.toString(sq.maxAmount(),""),"keywords",sq.keywords());}
}