package com.digitallibrary;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import com.digitallibrary.controller.AdminController;
import com.digitallibrary.service.CustomUserDetailsService;
import com.digitallibrary.service.UserService;

@WebMvcTest(AdminController.class)
@Import(SecurityConfig.class)
class AdminControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private UserService userService;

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

    private User user(Long id, String name, String email, String role) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setName(name);
        u.setEmail(email);
        u.setPassword("$2a$10$hashedsecret");
        u.setRole(role);
        return u;
    }

    @Test
    void adminCanListUsersWithoutPasswordField() throws Exception {
        when(userService.getAllUsers()).thenReturn(List.of(
                user(1L, "Libora Admin", "admin@libora.edu", "ADMIN"),
                user(2L, "Alice", "alice@libora.edu", "STUDENT")
        ));

        mockMvc.perform(get("/api/admin/users").session(sessionFor("admin@libora.edu", "ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].email").value("admin@libora.edu"))
                .andExpect(jsonPath("$[0].role").value("ADMIN"))
                .andExpect(jsonPath("$[1].name").value("Alice"))
                .andExpect(jsonPath("$[1].role").value("STUDENT"))
                .andExpect(content().string(not(containsString("password"))))
                .andExpect(content().string(not(containsString("hashedsecret"))));
    }

    @Test
    void studentCannotListUsers() throws Exception {
        mockMvc.perform(get("/api/admin/users").session(sessionFor("alice@libora.edu", "STUDENT")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanUpdateAnotherUsersRole() throws Exception {
        User updated = user(2L, "Alice", "alice@libora.edu", "UPLOADER");
        when(userService.updateUserRole(eq(2L), eq("UPLOADER"), eq("admin@libora.edu")))
                .thenReturn(Optional.of(updated));

        mockMvc.perform(patch("/api/admin/users/2/role")
                        .session(sessionFor("admin@libora.edu", "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"UPLOADER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(2))
                .andExpect(jsonPath("$.role").value("UPLOADER"))
                .andExpect(content().string(not(containsString("password"))));

        verify(userService).updateUserRole(2L, "UPLOADER", "admin@libora.edu");
    }

    @Test
    void adminCannotChangeOwnRole() throws Exception {
        when(userService.updateUserRole(eq(1L), eq("STUDENT"), eq("admin@libora.edu")))
                .thenThrow(new IllegalArgumentException("You cannot change your own role."));

        mockMvc.perform(patch("/api/admin/users/1/role")
                        .session(sessionFor("admin@libora.edu", "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"STUDENT\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("You cannot change your own role."));
    }

    @Test
    void updateRoleReturnsNotFoundWhenUserMissing() throws Exception {
        when(userService.updateUserRole(eq(999L), eq("UPLOADER"), eq("admin@libora.edu")))
                .thenReturn(Optional.empty());

        mockMvc.perform(patch("/api/admin/users/999/role")
                        .session(sessionFor("admin@libora.edu", "ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"UPLOADER\"}"))
                .andExpect(status().isNotFound());
    }
}
