package com.startupbridge.ai;
import com.startupbridge.entity.*;
import org.junit.jupiter.api.Test;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
class AiRolePrivacyTest {
    @Test void restrictedToolsAreNotAdvertisedOrExecutedForOrdinaryRoles(){
        var tools=new AiChatToolsService(null,null,null);
        for(Role role:new Role[]{Role.STUDENT,Role.ENTREPRENEUR,Role.INVESTOR}){
            User user=new User(){@Override public Long getId(){return 42L;}};user.setRole(role);
            assertFalse(tools.schemas(user).stream().anyMatch(t->t.name().equals("get_platform_stats")||t.name().equals("search_investors")));
            assertTrue(tools.execute(user,"get_platform_stats",Map.of("role","ADMIN")).contains("restricted"));
            assertTrue(tools.execute(user,"search_investors",Map.of()).contains("Restricted"));
        }
        assertTrue(tools.execute(null,"get_platform_stats",Map.of()).contains("restricted"));
        User admin=new User(){@Override public Long getId(){return 1L;}};admin.setRole(Role.ADMIN);
        assertTrue(tools.schemas(admin).stream().anyMatch(t->t.name().equals("get_platform_stats")));
    }
}
