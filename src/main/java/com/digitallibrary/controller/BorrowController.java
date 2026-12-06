package com.digitallibrary.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.digitallibrary.User;
import com.digitallibrary.dto.BorrowResponse;
import com.digitallibrary.service.BorrowService;
import com.digitallibrary.service.UserService;

@RestController
@RequestMapping("/api/borrows")
public class BorrowController {

    private final BorrowService borrowService;
    private final UserService userService;

    public BorrowController(BorrowService borrowService, UserService userService) {
        this.borrowService = borrowService;
        this.userService = userService;
    }

    @PostMapping("/{bookId}")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> borrowBook(
            @PathVariable Long bookId,
            Authentication authentication) {
        try {
            User borrower = requireCurrentUser(authentication);
            return borrowService.borrowBook(bookId, borrower)
                    .<ResponseEntity<?>>map(record ->
                            ResponseEntity.status(HttpStatus.CREATED).body(BorrowResponse.from(record)))
                    .orElse(ResponseEntity.notFound().build());
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", e.getMessage()));
        }
    }

    @PatchMapping("/{id}/return")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> returnBook(
            @PathVariable Long id,
            Authentication authentication) {
        try {
            User actor = requireCurrentUser(authentication);
            return borrowService.returnBook(id, actor)
                    .<ResponseEntity<?>>map(record -> ResponseEntity.ok(BorrowResponse.from(record)))
                    .orElse(ResponseEntity.notFound().build());
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/my")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public List<BorrowResponse> getMyBorrows(Authentication authentication) {
        User current = requireCurrentUser(authentication);
        return borrowService.getMyBorrows(current.getId()).stream()
                .map(BorrowResponse::from)
                .toList();
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public List<BorrowResponse> getAllBorrows() {
        return borrowService.getAllBorrows().stream()
                .map(BorrowResponse::from)
                .toList();
    }

    private User requireCurrentUser(Authentication authentication) {
        return userService.findByEmail(authentication.getName())
                .orElseThrow(() -> new IllegalStateException("Authenticated user not found."));
    }
}
