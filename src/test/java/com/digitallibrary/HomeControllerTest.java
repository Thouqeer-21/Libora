package com.digitallibrary;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(HomeController.class)
class HomeControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void unauthenticatedStudentDashboardRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/student-dashboard"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login"));
    }

    @Test
    void unauthenticatedAdminDashboardRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/admin-dashboard"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login"));
    }

    @Test
    void studentCanAccessStudentDashboard() throws Exception {
        mockMvc.perform(get("/student-dashboard")
                        .sessionAttr("userRole", "STUDENT")
                        .sessionAttr("userName", "Alice"))
                .andExpect(status().isOk())
                .andExpect(view().name("student-dashboard"))
                .andExpect(content().string(containsString("Alice")))
                .andExpect(content().string(containsString("href=\"/logout\"")));
    }

    @Test
    void studentCannotAccessAdminDashboard() throws Exception {
        mockMvc.perform(get("/admin-dashboard")
                        .sessionAttr("userRole", "STUDENT"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/student-dashboard"));
    }

    @Test
    void adminCanAccessAdminDashboard() throws Exception {
        mockMvc.perform(get("/admin-dashboard")
                        .sessionAttr("userRole", "ADMIN")
                        .sessionAttr("userName", "AdminUser"))
                .andExpect(status().isOk())
                .andExpect(view().name("admin-dashboard"))
                .andExpect(content().string(containsString("AdminUser")))
                .andExpect(content().string(containsString("href=\"/logout\"")));
    }

    @Test
    void adminCannotAccessStudentDashboard() throws Exception {
        mockMvc.perform(get("/student-dashboard")
                        .sessionAttr("userRole", "ADMIN"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/admin-dashboard"));
    }

    @Test
    void unauthenticatedStudentLibraryRedirectsToLogin() throws Exception {
        mockMvc.perform(get("/student-library"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login"));
    }

    @Test
    void studentCanAccessStudentLibrary() throws Exception {
        mockMvc.perform(get("/student-library")
                        .sessionAttr("userRole", "STUDENT"))
                .andExpect(status().isOk())
                .andExpect(view().name("student-library"))
                .andExpect(content().string(containsString("Student Resource Library")))
                .andExpect(content().string(containsString("href=\"/student-dashboard\"")))
                .andExpect(content().string(containsString("href=\"/logout\"")));
    }

    @Test
    void adminCannotAccessStudentLibrary() throws Exception {
        mockMvc.perform(get("/student-library")
                        .sessionAttr("userRole", "ADMIN"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/admin-dashboard"));
    }

    @Test
    void uploaderCanAccessStudentLibrary() throws Exception {
        mockMvc.perform(get("/student-library")
                        .sessionAttr("userRole", "UPLOADER"))
                .andExpect(status().isOk())
                .andExpect(view().name("student-library"))
                .andExpect(content().string(containsString("Student Resource Library")))
                .andExpect(content().string(containsString("href=\"/uploader-dashboard\"")))
                .andExpect(content().string(containsString("href=\"/logout\"")));
    }

    @Test
    void homePageShowsLoginAndSignupWhenLoggedOut() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(view().name("index"))
                .andExpect(content().string(containsString("href=\"/login\"")))
                .andExpect(content().string(containsString("href=\"/register\"")))
                .andExpect(content().string(containsString("href=\"/categories/computer-science\"")))
                .andExpect(content().string(containsString("href=\"/categories/electrical\"")))
                .andExpect(content().string(containsString("href=\"/categories/mechanical\"")))
                .andExpect(content().string(containsString("href=\"/categories/civil\"")))
                .andExpect(content().string(not(containsString("href=\"/logout\""))));
    }

    @Test
    void homePageShowsDashboardAndLogoutWhenLoggedIn() throws Exception {
        mockMvc.perform(get("/")
                        .sessionAttr("userRole", "STUDENT"))
                .andExpect(status().isOk())
                .andExpect(view().name("index"))
                .andExpect(content().string(containsString("href=\"/student-dashboard\"")))
                .andExpect(content().string(containsString("href=\"/logout\"")))
                .andExpect(content().string(not(containsString("href=\"/login\""))));

        mockMvc.perform(get("/")
                        .sessionAttr("userRole", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(view().name("index"))
                .andExpect(content().string(containsString("href=\"/admin-dashboard\"")))
                .andExpect(content().string(containsString("href=\"/logout\"")));

        mockMvc.perform(get("/")
                        .sessionAttr("userRole", "UPLOADER"))
                .andExpect(status().isOk())
                .andExpect(view().name("index"))
                .andExpect(content().string(containsString("href=\"/uploader-dashboard\"")))
                .andExpect(content().string(containsString("href=\"/logout\"")));
    }

    @Test
    void logoutInvalidatesSessionAndRedirectsToLogin() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("userId", 1L);
        session.setAttribute("userName", "Alice");
        session.setAttribute("userRole", "STUDENT");

        mockMvc.perform(get("/logout").session(session))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/login"));

        assertTrue(session.isInvalid());
    }

    @Test
    void categoryPagesArePublicAndRenderBranchDetails() throws Exception {
        mockMvc.perform(get("/categories/computer-science"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("Computer Science")))
                .andExpect(content().string(containsString("Data Structures &amp; Algorithms")))
                .andExpect(content().string(containsString("href=\"/login\"")))
                .andExpect(content().string(not(containsString("Back to Dashboard"))));

        mockMvc.perform(get("/categories/electrical"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("Electrical Engineering")))
                .andExpect(content().string(containsString("Circuit Theory &amp; Analysis")));

        mockMvc.perform(get("/categories/mechanical"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("Mechanical Engineering")))
                .andExpect(content().string(containsString("Thermodynamics")));

        mockMvc.perform(get("/categories/civil"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("Civil Engineering")))
                .andExpect(content().string(containsString("Structural Analysis")));
    }

    @Test
    void categoryPageShowsDashboardNavigationWhenAuthenticated() throws Exception {
        mockMvc.perform(get("/categories/computer-science")
                        .sessionAttr("userRole", "STUDENT"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("href=\"/student-dashboard\"")))
                .andExpect(content().string(containsString("Back to Dashboard")))
                .andExpect(content().string(containsString("href=\"/logout\"")));

        mockMvc.perform(get("/categories/electrical")
                        .sessionAttr("userRole", "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("href=\"/admin-dashboard\"")))
                .andExpect(content().string(containsString("Back to Dashboard")));

        mockMvc.perform(get("/categories/mechanical")
                        .sessionAttr("userRole", "UPLOADER"))
                .andExpect(status().isOk())
                .andExpect(view().name("category"))
                .andExpect(content().string(containsString("href=\"/uploader-dashboard\"")))
                .andExpect(content().string(containsString("Back to Dashboard")));
    }
}
