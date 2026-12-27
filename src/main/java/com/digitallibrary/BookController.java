
package com.digitallibrary;

import java.io.IOException;
import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;

import org.springframework.data.domain.Page;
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

    // Add a new book.
    @PostMapping
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> addBook(
            @Valid @RequestBody Book book,
            Authentication authentication) {

        try {
            User uploader = requireCurrentUser(authentication);
            Book saved = bookService.addBook(book, uploader);

            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Upload a PDF file.
    @PostMapping("/upload")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<?> uploadPdf(
            @RequestParam("file") MultipartFile file) {

        try {
            FileStorageService.UploadResult result =
                    fileStorageService.storePdf(file);

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "url", result.url(),
                    "storage", result.storage(),
                    "filename", result.filename()
            ));

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));

        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }

            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Failed to store uploaded PDF."));
        }
    }

    // Get all approved books.
    @GetMapping
    public List<Book> getAllBooks() {
        return bookService.getAllBooks();
    }

    // Search approved books by keyword and category.
    @GetMapping("/search")
    public List<Book> searchBooks(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category) {
        return bookService.searchBooks(keyword, category);
    }

    // Search approved books by title.
    @GetMapping("/search/title")
    public ResponseEntity<?> searchByTitle(
            @RequestParam String title) {

        try {
            return ResponseEntity.ok(
                    bookService.searchBooksByTitle(title)
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Search approved books by author.
    @GetMapping("/search/author")
    public ResponseEntity<?> searchByAuthor(
            @RequestParam String author) {

        try {
            return ResponseEntity.ok(
                    bookService.searchBooksByAuthor(author)
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Filter approved books by category.
    @GetMapping("/filter/category")
    public ResponseEntity<?> filterByCategory(
            @RequestParam String category) {

        try {
            return ResponseEntity.ok(
                    bookService.filterBooksByCategory(category)
            );
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Get approved books with pagination and sorting.
    @GetMapping("/page")
    public ResponseEntity<?> getBooksWithPagination(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String direction) {

        try {
            Page<Book> books = bookService.getBooksWithPagination(
                    page, size, sortBy, direction
            );

            return ResponseEntity.ok(books);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Get library statistics.
    @GetMapping("/stats")
    public Map<String, Object> getStats() {
        return bookService.getLibraryStats();
    }

    // Get books uploaded by the logged-in user.
    @GetMapping("/my")
    @PreAuthorize("isAuthenticated()")
    public List<Book> getMyBooks(Authentication authentication) {
        User current = requireCurrentUser(authentication);
        return bookService.getBooksByUploader(current.getId());
    }

    // Get pending books (admin only).
    @GetMapping("/pending")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Book> getPendingBooks() {
        return bookService.getPendingBooks();
    }

    // Get all books (admin only).
    @GetMapping("/all")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Book> getAllBooksForAdmin() {
        return bookService.getAllBooksForAdmin();
    }

    // Get a book by ID.
    @GetMapping("/{id}")
    public ResponseEntity<Book> getBookById(
            @PathVariable Long id,
            Authentication authentication) {

        User viewer = resolveOptionalUser(authentication);

        return bookService.getBookById(id, viewer)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Update a book.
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
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
        }
    }

    // Delete a book.
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public ResponseEntity<Void> deleteBook(
            @PathVariable Long id,
            Authentication authentication) {

        User actor = requireCurrentUser(authentication);

        if (!bookService.deleteBook(id, actor)) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.noContent().build();
    }

    // Approve a book (admin only).
    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Book> approveBook(@PathVariable Long id) {
        return bookService.approveBook(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // Reject a book (admin only).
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

    // Require an authenticated user.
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

    // Resolve an optional authenticated user.
    private User resolveOptionalUser(Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getPrincipal())) {
            return null;
        }

        return userService.findByEmail(authentication.getName())
                .orElse(null);
    }
}
