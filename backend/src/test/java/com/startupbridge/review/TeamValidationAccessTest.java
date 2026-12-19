package com.startupbridge.review;
import com.startupbridge.entity.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class TeamValidationAccessTest {
    static User student(long id){var u=new User(){public Long getId(){return id;}};u.setRole(Role.STUDENT);return u;}
    final Campus campus=new Campus(null,null,null,null,null){
        @Override boolean member(long idea,long uid){return idea==9&&(uid==1||uid==2);}
        @Override boolean has(String sql,Object... args){return sql.contains("owner_id")&&num(args[0])==9&&num(args[1])==1;}
        @Override Map<String,Object> one(String sql,Object... args){
            var r=new HashMap<String,Object>(Map.of("title","Waste2Worth","sector","Recycling","details","Household scrap collection","skills","Java","owner_id",1L));r.put("sid",null);return r;
        }
    };
    @Test void acceptedMemberReadOnly(){
        assertThrows(Exception.class,()->campus.validationProject(student(2),-9,true));
        assertThrows(Exception.class,()->campus.validationProject(student(2),-9,false));
        assertDoesNotThrow(()->campus.validationProject(student(1),-9,false));
        assertThrows(Exception.class,()->campus.validationProject(student(3),-9,true));
    }
    @Test void teamReportsAndRemovedMember(){
        assertFalse(campus.studentReportAccess(student(2),-9,1));
        assertFalse(campus.studentReportAccess(student(1),-9,2));
        assertTrue(campus.ownsStudentReport(student(1),-9,1));
        assertFalse(campus.studentReportAccess(student(3),-9,3));
        assertFalse(campus.studentReportAccess(student(2),10,1));
        assertTrue(campus.studentReportAccess(student(1),10,1));
    }
}
