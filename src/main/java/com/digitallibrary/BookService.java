
package com.digitallibrary;

import java.net.URI;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.digitallibrary.repository.BorrowRecordRepository;

@Service
public class BookService {

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_REJECTED = "REJECTED";

    private static final int MAX_PAGE_SIZE = 50;

    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of(
            "id", "title", "author", "category", "createdAt"
    );

    private final BookRepository bookRepository;
    private final BorrowRecordRepository borrowRecordRepository;

    public BookService(
            BookRepository bookRepository,
            BorrowRecordRepository borrowRecordRepository) {
        this.bookRepository = bookRepository;
        this.borrowRecordRepository = borrowRecordRepository;
    }

    // Add a new book.
    public Book addBook(Book book, User uploader) {
        validateBook(book);

        Book entity = new Book();
        entity.setTitle(book.getTitle().trim());
        entity.setAuthor(book.getAuthor().trim());
        entity.setDescription(
                book.getDescription() != null
                        ? book.getDescription().trim()
                        : ""
        );
        entity.setCategory(book.getCategory().trim());
        entity.setResourceUrl(normalizeUrl(book.getResourceUrl()));
        entity.setCreatedAt(LocalDateTime.now());

        if (uploader != null) {
            entity.setUploadedByUserId(uploader.getId());
            entity.setUploadedByName(uploader.getName());

            boolean isAdmin = "ADMIN".equalsIgnoreCase(uploader.getRole());
            entity.setStatus(isAdmin ? STATUS_APPROVED : STATUS_PENDING);
        } else {
            entity.setStatus(STATUS_PENDING);
        }

        return bookRepository.save(entity);
    }

    // Get only approved books for public users.
    public List<Book> getAllBooks() {
        return bookRepository.findApprovedBooks();
    }

    // Get approved books with pagination and sorting.
    public Page<Book> getBooksWithPagination(
            int page,
            int size,
            String sortBy,
            String direction) {

        if (page < 0) {
            throw new IllegalArgumentException(
                    "Page number cannot be negative."
            );
        }

        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new IllegalArgumentException(
                    "Page size must be between 1 and " + MAX_PAGE_SIZE + "."
            );
        }

        if (sortBy == null || !ALLOWED_SORT_FIELDS.contains(sortBy)) {
            throw new IllegalArgumentException(
                    "Invalid sort field. Allowed fields: "
                            + ALLOWED_SORT_FIELDS
            );
        }

        Sort.Direction sortDirection;

        try {
            sortDirection = Sort.Direction.fromString(direction);
        } catch (IllegalArgumentException | NullPointerException ex) {
            throw new IllegalArgumentException(
                    "Sort direction must be either asc or desc."
            );
        }

        PageRequest pageable = PageRequest.of(
                page,
                size,
                Sort.by(sortDirection, sortBy)
        );

        return bookRepository.findApprovedBooksPaginated(pageable);
    }

    // Get all books for admin.
    public List<Book> getAllBooksForAdmin() {
        return bookRepository.findAllByOrderByIdDesc();
    }

    // Get pending books for admin.
    public List<Book> getPendingBooks() {
        return bookRepository.findByStatusOrderByIdDesc(STATUS_PENDING);
    }

    // Get books uploaded by a user.
    public List<Book> getBooksByUploader(Long userId) {
        return bookRepository.findByUploadedByUserIdOrderByIdDesc(userId);
    }

    // Get a book only if the viewer is allowed to see it.
    public Optional<Book> getBookById(Long id, User viewer) {
        return bookRepository.findById(id)
                .filter(book -> isVisibleTo(book, viewer));
    }

    // Delete a book and its borrowing records.
    @Transactional
    public boolean deleteBook(Long id, User actor) {
        Optional<Book> existingOpt = bookRepository.findById(id);

        if (existingOpt.isEmpty()) {
            return false;
        }

        Book existing = existingOpt.get();

        if (!canManage(existing, actor)) {
            throw new AccessDeniedException(
                    "You can only delete resources you uploaded."
            );
        }

        borrowRecordRepository.deleteByBookId(id);
        bookRepository.deleteById(id);

        return true;
    }

    // Get library statistics.
    public Map<String, Object> getLibraryStats() {
        List<Book> approved = bookRepository.findApprovedBooks();

        Map<String, Long> categoryCounts = new LinkedHashMap<>();

        categoryCounts.put("Computer Science", 0L);
        categoryCounts.put("Electrical Engineering", 0L);
        categoryCounts.put("Mechanical Engineering", 0L);
        categoryCounts.put("Civil Engineering", 0L);

        for (Book book : approved) {
            String category = book.getCategory() == null
                    || book.getCategory().isBlank()
                    ? "Other"
                    : book.getCategory().trim();

            categoryCounts.merge(category, 1L, Long::sum);
        }

        return Map.of(
                "totalApproved", approved.size(),
                "categoryCounts", categoryCounts
        );
    }

    // Search approved books by keyword and optional category.
    public List<Book> searchBooks(String keyword, String category) {
        keyword = normalizeSearch(keyword);
        category = normalizeSearch(category);

        return bookRepository.searchBooks(keyword, category);
    }

    // Search approved books by title.
    public List<Book> searchBooksByTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException(
                    "Search title is required."
            );
        }

        return bookRepository.searchApprovedByTitle(title.trim());
    }

    // Search approved books by author.
    public List<Book> searchBooksByAuthor(String author) {
        if (author == null || author.isBlank()) {
            throw new IllegalArgumentException(
                    "Author name is required."
            );
        }

        return bookRepository.searchApprovedByAuthor(author.trim());
    }

    // Filter approved books by category.
    public List<Book> filterBooksByCategory(String category) {
        if (category == null || category.isBlank()) {
            throw new IllegalArgumentException(
                    "Category is required."
            );
        }

        return bookRepository.filterApprovedByCategory(category.trim());
    }

    // Update a book.
    public Optional<Book> updateBook(
            Long id,
            Book updatedBook,
            User actor) {

        validateBook(updatedBook);

        return bookRepository.findById(id).map(existingBook -> {

            if (!canManage(existingBook, actor)) {
                throw new AccessDeniedException(
                        "You can only edit resources you uploaded."
                );
            }

            existingBook.setTitle(updatedBook.getTitle().trim());
            existingBook.setAuthor(updatedBook.getAuthor().trim());

            existingBook.setDescription(
                    updatedBook.getDescription() != null
                            ? updatedBook.getDescription().trim()
                            : ""
            );

            existingBook.setCategory(updatedBook.getCategory().trim());
            existingBook.setResourceUrl(
                    normalizeUrl(updatedBook.getResourceUrl())
            );

            if (actor == null
                    || !"ADMIN".equalsIgnoreCase(actor.getRole())) {
                existingBook.setStatus(STATUS_PENDING);
                existingBook.setReviewNote(null);
            }

            return bookRepository.save(existingBook);
        });
    }

    // Approve a book only when its resource URL is valid.
    public Optional<Book> approveBook(Long id) {
        return bookRepository.findById(id).map(book -> {

            validateApprovalResourceUrl(book.getResourceUrl());

            book.setStatus(STATUS_APPROVED);
            book.setReviewNote(null);

            return bookRepository.save(book);
        });
    }

    // Reject a book.
    public Optional<Book> rejectBook(Long id, String reason) {
        return bookRepository.findById(id).map(book -> {

            String reviewNote = reason != null && !reason.isBlank()
                    ? reason.trim()
                    : "Rejected by admin.";

            if (reviewNote.length() > 500) {
                throw new IllegalArgumentException(
                        "Review note cannot exceed 500 characters."
                );
            }

            book.setStatus(STATUS_REJECTED);
            book.setReviewNote(reviewNote);

            return bookRepository.save(book);
        });
    }

    // Check whether a book is visible to a user.
    private boolean isVisibleTo(Book book, User viewer) {
        if (STATUS_APPROVED.equalsIgnoreCase(book.getStatus())) {
            return true;
        }

        if (viewer == null) {
            return false;
        }

        if ("ADMIN".equalsIgnoreCase(viewer.getRole())) {
            return true;
        }

        return book.getUploadedByUserId() != null
                && book.getUploadedByUserId().equals(viewer.getId());
    }

    // Check whether a user can manage a book.
    private boolean canManage(Book book, User actor) {
        if (actor == null) {
            return false;
        }

        if ("ADMIN".equalsIgnoreCase(actor.getRole())) {
            return true;
        }

        return book.getUploadedByUserId() != null
                && book.getUploadedByUserId().equals(actor.getId());
    }

    // Validate book information.
    private void validateBook(Book book) {
        if (book == null) {
            throw new IllegalArgumentException(
                    "Book information is required."
            );
        }

        if (book.getTitle() == null || book.getTitle().isBlank()) {
            throw new IllegalArgumentException(
                    "Book title is required."
            );
        }

        if (book.getTitle().trim().length() < 2
                || book.getTitle().trim().length() > 150) {
            throw new IllegalArgumentException(
                    "Title must be between 2 and 150 characters."
            );
        }

        if (book.getAuthor() == null || book.getAuthor().isBlank()) {
            throw new IllegalArgumentException(
                    "Author name is required."
            );
        }

        if (book.getAuthor().trim().length() < 2
                || book.getAuthor().trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Author name must be between 2 and 100 characters."
            );
        }

        if (book.getCategory() == null || book.getCategory().isBlank()) {
            throw new IllegalArgumentException(
                    "Category is required."
            );
        }

        if (book.getCategory().trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Category cannot exceed 100 characters."
            );
        }

        if (book.getDescription() != null
                && book.getDescription().length() > 1000) {
            throw new IllegalArgumentException(
                    "Description cannot exceed 1000 characters."
            );
        }

        String url = normalizeUrl(book.getResourceUrl());

        // A URL is optional during submission.
        if (url != null && !isValidResourceUrl(url)) {
            throw new IllegalArgumentException(
                    "Resource URL must be a valid HTTP/HTTPS URL "
                            + "or a local uploads path."
            );
        }
    }

    // Require a valid resource URL before approval.
    private void validateApprovalResourceUrl(String resourceUrl) {
        String url = normalizeUrl(resourceUrl);

        if (url == null || !isValidResourceUrl(url)) {
            throw new IllegalArgumentException(
                    "Cannot approve this book. A valid HTTP/HTTPS resource URL "
                            + "or local /uploads/ file path is required."
            );
        }
    }

    // Validate external URLs and local uploads paths.
    private boolean isValidResourceUrl(String url) {
        try {
            URI uri = URI.create(url);

            if (url.startsWith("/uploads/")) {
                String path = uri.getPath();

                if (path == null || path.length() <= "/uploads/".length()) {
                    return false;
                }

                if (uri.getQuery() != null || uri.getFragment() != null) {
                    return false;
                }

                String filePath = path.substring("/uploads/".length());

                return !filePath.isBlank()
                        && !filePath.contains("\\")
                        && !filePath.contains("//")
                        && !List.of(filePath.split("/")).contains("..");
            }

            String scheme = uri.getScheme();

            return uri.isAbsolute()
                    && scheme != null
                    && (scheme.equalsIgnoreCase("http")
                        || scheme.equalsIgnoreCase("https"))
                    && uri.getHost() != null
                    && !uri.getHost().isBlank();

        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    // Convert empty URLs to null.
    private String normalizeUrl(String url) {
        if (url == null || url.isBlank()) {
            return null;
        }

        return url.trim();
    }

    // Normalize search inputs.
    private String normalizeSearch(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        return value.trim();
    }
}
