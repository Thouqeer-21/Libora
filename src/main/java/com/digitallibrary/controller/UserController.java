

package com.digitallibrary.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.digitallibrary.User;
import com.digitallibrary.dto.LoginRequest;
import com.digitallibrary.service.UserService;
import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/users")
@CrossOrigin(origins = "*")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {

        try {
            User savedUser = userService.registerUser(user);

            savedUser.setPassword(null);

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(savedUser);

        } catch (RuntimeException e) {

            return ResponseEntity.badRequest()
                    .body(e.getMessage());
        }
    }
    @PostMapping("/login")
public ResponseEntity<?> loginUser(
        @RequestBody LoginRequest request,
        HttpSession session) {

    try {
        User user = userService.loginUser(
                request.getEmail(),
                request.getPassword()
        );
        session.setAttribute("userId", user.getId());
session.setAttribute("userName", user.getName());
session.setAttribute("userRole", user.getRole());

        user.setPassword(null);

        return ResponseEntity.ok(user);

    } catch (RuntimeException e) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(e.getMessage());
    }
}
}
