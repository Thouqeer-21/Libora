package com.digitallibrary;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.digitallibrary.controller.AdminResourcePageController;
import com.digitallibrary.service.CustomUserDetailsService;

@WebMvcTest(AdminResourcePageController.class)
@Import(SecurityConfig.class)
class AdminResourcePageControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    private MockHttpSession sessionFor(String email, String role) {
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(new UsernamePasswordAuthenticationToken(
                email,
                "N/A",
                List.of(new SimpleGrantedAuthority("ROLE_" + role))
        ));
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(
                HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
                context
        );
        return session;
    }

    @Test
    void unauthenticatedManageUsersRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/manage-users"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login?redirect=/manage-users"));
    }

    @Test
    void studentIsDeniedAccessToManageUsers() throws Exception {
        mockMvc.perform(get("/manage-users").session(sessionFor("alice@libora.edu", "STUDENT")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanAccessManageUsersPage() throws Exception {
        mockMvc.perform(get("/manage-users").session(sessionFor("admin@libora.edu", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(view().name("manage-users"))
                .andExpect(content().string(containsString("Manage Users")))
                .andExpect(content().string(containsString("href=\"/admin-dashboard\"")));
    }

    @Test
    void unauthenticatedManageCategoriesRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/manage-categories"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login?redirect=/manage-categories"));
    }

    @Test
    void studentIsDeniedAccessToManageCategories() throws Exception {
        mockMvc.perform(get("/manage-categories").session(sessionFor("alice@libora.edu", "STUDENT")))
                .andExpect(status().isForbidden());
    }

    @Test
    void uploaderIsDeniedAccessToManageCategories() throws Exception {
        mockMvc.perform(get("/manage-categories").session(sessionFor("uploader@libora.edu", "UPLOADER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanAccessManageCategoriesPage() throws Exception {
        mockMvc.perform(get("/manage-categories").session(sessionFor("admin@libora.edu", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(view().name("manage-categories"))
                .andExpect(content().string(containsString("Engineering Categories")))
                .andExpect(content().string(containsString("href=\"/manage-resources\"")))
                .andExpect(content().string(containsString("href=\"/admin-dashboard\"")));
    }

    @Test
    void unauthenticatedUploaderDashboardRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/uploader-dashboard"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login?redirect=/uploader-dashboard"));
    }

    @Test
    void uploaderCanAccessUploaderDashboard() throws Exception {
        mockMvc.perform(get("/uploader-dashboard").session(sessionFor("uploader@libora.edu", "UPLOADER")))
                .andExpect(status().isOk())
                .andExpect(view().name("uploader-dashboard"))
                .andExpect(content().string(containsString("Uploader Dashboard")));
    }

    @Test
    void studentAndAdminCannotAccessUploaderDashboard() throws Exception {
        mockMvc.perform(get("/uploader-dashboard").session(sessionFor("alice@libora.edu", "STUDENT")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/uploader-dashboard").session(sessionFor("admin@libora.edu", "ADMIN")))
                .andExpect(status().isForbidden());
    }

    @Test
    void unauthenticatedMySubmissionsRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/my-submissions"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login?redirect=/my-submissions"));
    }

    @Test
    void uploaderCanAccessMySubmissions() throws Exception {
        mockMvc.perform(get("/my-submissions").session(sessionFor("uploader@libora.edu", "UPLOADER")))
                .andExpect(status().isOk())
                .andExpect(view().name("my-submissions"))
                .andExpect(content().string(containsString("My Submissions")));
    }

    @Test
    void studentAndAdminCannotAccessMySubmissions() throws Exception {
        mockMvc.perform(get("/my-submissions").session(sessionFor("alice@libora.edu", "STUDENT")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/my-submissions").session(sessionFor("admin@libora.edu", "ADMIN")))
                .andExpect(status().isForbidden());
    }

    @Test
    void uploaderStudentAndAdminCanAccessAddResource() throws Exception {
        MockHttpSession uploaderSession = sessionFor("uploader@libora.edu", "UPLOADER");
        uploaderSession.setAttribute("userRole", "UPLOADER");
        mockMvc.perform(get("/add-resource").session(uploaderSession))
                .andExpect(status().isOk())
                .andExpect(view().name("add-resource"))
                .andExpect(content().string(containsString("href=\"/uploader-dashboard\"")))
                .andExpect(content().string(containsString("Back to Uploader Dashboard")));

        MockHttpSession studentSession = sessionFor("alice@libora.edu", "STUDENT");
        studentSession.setAttribute("userRole", "STUDENT");
        mockMvc.perform(get("/add-resource").session(studentSession))
                .andExpect(status().isOk())
                .andExpect(view().name("add-resource"))
                .andExpect(content().string(containsString("href=\"/student-dashboard\"")))
                .andExpect(content().string(containsString("Back to Student Dashboard")));

        MockHttpSession adminSession = sessionFor("admin@libora.edu", "ADMIN");
        adminSession.setAttribute("userRole", "ADMIN");
        mockMvc.perform(get("/add-resource").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(view().name("add-resource"))
                .andExpect(content().string(containsString("href=\"/admin-dashboard\"")))
                .andExpect(content().string(containsString("Back to Admin Dashboard")));
    }
}
