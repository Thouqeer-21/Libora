

package com.digitallibrary;


import java.io.IOException;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationCredentialsNotFoundException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.digitallibrary.service.FileStorageService;
import com.digitallibrary.service.UserService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/books")
public class BookController {

    private final BookService bookService;
    private final UserService userService;
    private final FileStorageService fileStorageService;

    public BookController(
            BookService bookService,
            UserService userService,
            FileStorageService fileStorageService) {
        this.bookService = bookService;
        this.userService = userService;
        this.fileStorageService = fileStorageService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
public ResponseEntity<?> addBook(@Valid @RequestBody Book book, Authentication authentication) {
        try {
            User uploader = requireCurrentUser(authentication);
            Book saved = bookService.addBook(book, uploader);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/upload")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> uploadPdf(@RequestParam("file") MultipartFile file) {
        try {
            FileStorageService.UploadResult result = fileStorageService.storePdf(file);
            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "url", result.url(),
                    "storage", result.storage(),
                    "filename", result.filename()
            ));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Failed to store uploaded PDF."));
        }
    }

    @GetMapping
    public List<Book> getAllBooks() {
        return bookService.getAllBooks();
    }

    @GetMapping("/search")
    public List<Book> searchBooks(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category) {
        return bookService.searchBooks(keyword, category);
    }

    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        return bookService.getLibraryStats();
    }

    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public List<Book> getMyBooks(Authentication authentication) {
        User current = requireCurrentUser(authentication);
        return bookService.getBooksByUploader(current.getId());
    }

    @GetMapping("/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Book> getPendingBooks() {
        return bookService.getPendingBooks();
    }

    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Book> getAllBooksForAdmin() {
        return bookService.getAllBooksForAdmin();
    }
    // Get approved books with pagination
@GetMapping("/page")
public ResponseEntity<?> getBooksWithPagination(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "5") int size,
        @RequestParam(defaultValue = "id") String sortBy,
        @RequestParam(defaultValue = "desc") String direction) {
    try {
        return ResponseEntity.ok(
                bookService.getBooksWithPagination(page, size, sortBy, direction)
        );
    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
    }
}

// Search approved books by title
@GetMapping("/search/title")
public ResponseEntity<?> searchBooksByTitle(@RequestParam String title) {
    try {
        return ResponseEntity.ok(bookService.searchBooksByTitle(title));
    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
    }
}

// Search approved books by author
@GetMapping("/search/author")
public ResponseEntity<?> searchBooksByAuthor(@RequestParam String author) {
    try {
        return ResponseEntity.ok(bookService.searchBooksByAuthor(author));
    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
    }
}

// Filter approved books by category
@GetMapping("/filter/category")
public ResponseEntity<?> filterBooksByCategory(@RequestParam String category) {
    try {
        return ResponseEntity.ok(bookService.filterBooksByCategory(category));
    } catch (IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
    }
}

    @GetMapping("/{id}")
    public ResponseEntity<Book> getBookById(@PathVariable Long id, Authentication authentication) {
        User viewer = resolveOptionalUser(authentication);
        return bookService.getBookById(id, viewer)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> updateBook(
            @PathVariable Long id,
           @Valid @RequestBody Book updatedBook,
            Authentication authentication) {
        try {
            User actor = requireCurrentUser(authentication);
            return bookService.updateBook(id, updatedBook, actor)
                    .<ResponseEntity<?>>map(ResponseEntity::ok)
                    .orElse(ResponseEntity.notFound().build());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<Void> deleteBook(@PathVariable Long id, Authentication authentication) {
        User actor = requireCurrentUser(authentication);
        if (!bookService.deleteBook(id, actor)) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Book> approveBook(@PathVariable Long id) {
        return bookService.approveBook(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Book> rejectBook(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String reason = body != null ? body.get("reason") : null;
        return bookService.rejectBook(id, reason)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    private User requireCurrentUser(Authentication authentication) {

    if (authentication == null
            || !authentication.isAuthenticated()
            || "anonymousUser".equals(authentication.getPrincipal())) {

        throw new AuthenticationCredentialsNotFoundException(
                "Authentication required. Please log in."
        );
    }

    return userService.findByEmail(authentication.getName())
            .orElseThrow(() ->
                    new AuthenticationCredentialsNotFoundException(
                            "Authenticated user not found. Please log in again."
                    ));
}

    private User resolveOptionalUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getPrincipal())) {
            return null;
        }
        return userService.findByEmail(authentication.getName()).orElse(null);
    }
}
