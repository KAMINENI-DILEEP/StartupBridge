package com.startupbridge.entity;
import jakarta.persistence.*;
@Entity @Table(name="platform_settings")
public class PlatformSettings {
 @Id private Long id=1L;
 @Column(nullable=false) public boolean darkMode=true;
 @Column(nullable=false) public boolean studentLogin=true;
 @Column(nullable=false) public boolean entrepreneurLogin=true;
 @Column(nullable=false) public boolean investorLogin=true;
 @Column(nullable=false) public boolean studentRegistration=true;
 @Column(nullable=false) public boolean entrepreneurRegistration=true;
 @Column(nullable=false) public boolean investorRegistration=true;
 public Long getId(){return id;}
 public boolean loginAllowed(Role role){return role!=null && switch(role){case ADMIN->true;case STUDENT->studentLogin;case ENTREPRENEUR->entrepreneurLogin;case INVESTOR->investorLogin;};}
 public boolean registrationAllowed(Role role){return role!=null && switch(role){case ADMIN->false;case STUDENT->studentRegistration;case ENTREPRENEUR->entrepreneurRegistration;case INVESTOR->investorRegistration;};}
}
