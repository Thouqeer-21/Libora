
package com.digitallibrary.service;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.digitallibrary.User;
import com.digitallibrary.dto.RegisterRequest;
import com.digitallibrary.repository.UserRepository;

@Service
public class UserService {

    public static final Set<String> VALID_ROLES =
            Set.of("STUDENT", "UPLOADER", "ADMIN");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public User registerUser(RegisterRequest request) {

        if (request.getName() == null || request.getName().isBlank()) {
            throw new IllegalArgumentException("Full name is required.");
        }

        if (request.getEmail() == null || request.getEmail().isBlank()) {
            throw new IllegalArgumentException("Email address is required.");
        }

        if (request.getPassword() == null
                || request.getPassword().length() < 6) {
            throw new IllegalArgumentException(
                    "Password must be at least 6 characters.");
        }

        String normalizedEmail =
                request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException(
                    "Email already registered!");
        }

        User user = new User();
        user.setName(request.getName().trim());
        user.setEmail(normalizedEmail);
        user.setRole("STUDENT");
        user.setPassword(
                passwordEncoder.encode(request.getPassword()));

        return userRepository.save(user);
    }

    public Optional<User> findByEmail(String email) {

        if (email == null || email.isBlank()) {
            return Optional.empty();
        }

        return userRepository.findByEmail(
                email.trim().toLowerCase());
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public Optional<User> updateUserRole(Long id, String role) {
        return updateUserRole(id, role, null);
    }

    public Optional<User> updateUserRole(Long id, String role, String actingEmail) {

        if (role == null
                || !VALID_ROLES.contains(role.trim().toUpperCase())) {
            throw new IllegalArgumentException(
                    "Invalid role. Allowed roles: STUDENT, UPLOADER, ADMIN.");
        }

        String normalizedRole = role.trim().toUpperCase();
        String normalizedActor = actingEmail == null
                ? null
                : actingEmail.trim().toLowerCase();

        return userRepository.findById(id).map(user -> {
            if (normalizedActor != null
                    && !normalizedActor.isBlank()
                    && user.getEmail() != null
                    && user.getEmail().trim().toLowerCase().equals(normalizedActor)) {
                throw new IllegalArgumentException(
                        "You cannot change your own role.");
            }
            user.setRole(normalizedRole);
            return userRepository.save(user);
        });
    }
}
