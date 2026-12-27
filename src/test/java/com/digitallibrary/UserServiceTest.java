package com.digitallibrary;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.digitallibrary.repository.UserRepository;
import com.digitallibrary.service.UserService;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @InjectMocks
    private UserService userService;

    @Test
    void updateUserRoleUpdatesAnotherUser() {
        User target = new User();
        target.setEmail("alice@libora.edu");
        target.setRole("STUDENT");
        when(userRepository.findById(2L)).thenReturn(Optional.of(target));
        when(userRepository.save(target)).thenReturn(target);

        Optional<User> result = userService.updateUserRole(2L, " uploader ", "admin@libora.edu");

        assertTrue(result.isPresent());
        assertEquals("UPLOADER", result.get().getRole());
        verify(userRepository).save(target);
    }

    @Test
    void updateUserRoleRejectsSelfRoleChangeCaseInsensitively() {
        User admin = new User();
        admin.setEmail("Admin@Libora.edu");
        admin.setRole("ADMIN");
        when(userRepository.findById(1L)).thenReturn(Optional.of(admin));

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> userService.updateUserRole(1L, "STUDENT", "admin@libora.edu")
        );

        assertEquals("You cannot change your own role.", ex.getMessage());
        verify(userRepository, never()).save(admin);
    }

    @Test
    void updateUserRoleRejectsInvalidRole() {
        assertThrows(
                IllegalArgumentException.class,
                () -> userService.updateUserRole(2L, "SUPERADMIN", "admin@libora.edu")
        );
    }

    @Test
    void updateUserRoleReturnsEmptyWhenUserMissing() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());

        Optional<User> result = userService.updateUserRole(99L, "UPLOADER", "admin@libora.edu");

        assertTrue(result.isEmpty());
    }
}
