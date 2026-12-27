
package com.digitallibrary;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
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

    private final BookRepository bookRepository;
    private final BorrowRecordRepository borrowRecordRepository;

    public BookService(
            BookRepository bookRepository,
            BorrowRecordRepository borrowRecordRepository) {
        this.bookRepository = bookRepository;
        this.borrowRecordRepository = borrowRecordRepository;
    }

    public Book addBook(Book book, User uploader) {
        validateBook(book);

        Book entity = new Book();
        entity.setTitle(book.getTitle().trim());
        entity.setAuthor(book.getAuthor().trim());
        entity.setDescription(
                book.getDescription() != null ? book.getDescription().trim() : "");
        entity.setCategory(book.getCategory().trim());
        entity.setResourceUrl(book.getResourceUrl().trim());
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

    public List<Book> getAllBooks() {
        return bookRepository.findApprovedBooks();
    }

    // Pagination and sorting for approved books
    public Page<Book> getBooksWithPagination(
            int page,
            int size,
            String sortBy,
            String direction) {

        if (page < 0) {
            throw new IllegalArgumentException(
                    "Page number cannot be negative.");
        }

        if (size < 1 || size > 50) {
            throw new IllegalArgumentException(
                    "Page size must be between 1 and 50.");
        }

        List<String> allowedSortFields = List.of(
                "id",
                "title",
                "author",
                "category",
                "createdAt"
        );

        if (sortBy == null || !allowedSortFields.contains(sortBy)) {
            throw new IllegalArgumentException(
                    "Invalid sorting field.");
        }

        if (direction == null ||
                (!direction.equalsIgnoreCase("asc")
                && !direction.equalsIgnoreCase("desc"))) {
            throw new IllegalArgumentException(
                    "Sort direction must be 'asc' or 'desc'.");
        }

        Sort.Direction sortDirection =
                Sort.Direction.fromString(direction);

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(sortDirection, sortBy)
        );

        return bookRepository.findApprovedBooksPaginated(pageable);
    }

    public List<Book> getAllBooksForAdmin() {
        return bookRepository.findAllByOrderByIdDesc();
    }

    public List<Book> getPendingBooks() {
        return bookRepository.findByStatusOrderByIdDesc(STATUS_PENDING);
    }

    public List<Book> getBooksByUploader(Long userId) {
        return bookRepository.findByUploadedByUserIdOrderByIdDesc(userId);
    }

    public Optional<Book> getBookById(Long id, User viewer) {
        return bookRepository.findById(id)
                .filter(book -> isVisibleTo(book, viewer));
    }

    @Transactional
    public boolean deleteBook(Long id, User actor) {
        Optional<Book> existingOpt = bookRepository.findById(id);

        if (existingOpt.isEmpty()) {
            return false;
        }

        Book existing = existingOpt.get();

        if (!canManage(existing, actor)) {
            throw new AccessDeniedException(
                    "You can only delete resources you uploaded.");
        }

        borrowRecordRepository.deleteByBookId(id);
        bookRepository.deleteById(id);

        return true;
    }

    public Map<String, Object> getLibraryStats() {
        List<Book> approved = bookRepository.findApprovedBooks();

        Map<String, Long> categoryCounts = new LinkedHashMap<>();

        categoryCounts.put("Computer Science", 0L);
        categoryCounts.put("Electrical Engineering", 0L);
        categoryCounts.put("Mechanical Engineering", 0L);
        categoryCounts.put("Civil Engineering", 0L);

        for (Book book : approved) {
            String cat = book.getCategory() == null
                    || book.getCategory().isBlank()
                    ? "Other"
                    : book.getCategory().trim();

            categoryCounts.merge(cat, 1L, Long::sum);
        }

        return Map.of(
                "totalApproved", approved.size(),
                "categoryCounts", categoryCounts
        );
    }

    public List<Book> searchBooks(String keyword, String category) {
        if (keyword != null && keyword.isBlank()) {
            keyword = null;
        }

        if (category != null && category.isBlank()) {
            category = null;
        }

        return bookRepository.searchBooks(keyword, category);
    }
    // Search approved resources by title
    public List<Book> searchBooksByTitle(String title) {
        if (title == null || title.isBlank()) {
            throw new IllegalArgumentException("Search title is required.");
        }

        return bookRepository.searchApprovedByTitle(title.trim());
    }

    // Search approved resources by author
    public List<Book> searchBooksByAuthor(String author) {
        if (author == null || author.isBlank()) {
            throw new IllegalArgumentException("Author name is required.");
        }

        return bookRepository.searchApprovedByAuthor(author.trim());
    }

    // Filter approved resources by category
    public List<Book> filterBooksByCategory(String category) {
        if (category == null || category.isBlank()) {
            throw new IllegalArgumentException("Category is required.");
        }

        return bookRepository.findApprovedByCategory(category.trim());
    }


    public Optional<Book> updateBook(
            Long id,
            Book updatedBook,
            User actor) {

        validateBook(updatedBook);

        return bookRepository.findById(id).map(existingBook -> {

            if (!canManage(existingBook, actor)) {
                throw new AccessDeniedException(
                        "You can only edit resources you uploaded.");
            }

            existingBook.setTitle(updatedBook.getTitle().trim());
            existingBook.setAuthor(updatedBook.getAuthor().trim());

            existingBook.setDescription(
                    updatedBook.getDescription() != null
                            ? updatedBook.getDescription().trim()
                            : "");

            existingBook.setCategory(updatedBook.getCategory().trim());
            existingBook.setResourceUrl(updatedBook.getResourceUrl().trim());

            if (actor == null ||
                    !"ADMIN".equalsIgnoreCase(actor.getRole())) {
                existingBook.setStatus(STATUS_PENDING);
                existingBook.setReviewNote(null);
            }

            return bookRepository.save(existingBook);
        });
    }

    public Optional<Book> approveBook(Long id) {
        return bookRepository.findById(id).map(book -> {
            book.setStatus(STATUS_APPROVED);
            book.setReviewNote(null);

            return bookRepository.save(book);
        });
    }

    public Optional<Book> rejectBook(Long id, String reason) {
        return bookRepository.findById(id).map(book -> {
            book.setStatus(STATUS_REJECTED);

            book.setReviewNote(
                    reason != null && !reason.isBlank()
                            ? reason.trim()
                            : "Rejected by admin.");

            return bookRepository.save(book);
        });
    }

    private boolean isVisibleTo(Book book, User viewer) {
        if (book.getStatus() == null ||
                STATUS_APPROVED.equalsIgnoreCase(book.getStatus())) {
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

    private void validateBook(Book book) {
        if (book.getTitle() == null || book.getTitle().isBlank()) {
            throw new IllegalArgumentException(
                    "Book title is required.");
        }

        if (book.getAuthor() == null || book.getAuthor().isBlank()) {
            throw new IllegalArgumentException(
                    "Author name is required.");
        }

        if (book.getCategory() == null || book.getCategory().isBlank()) {
            throw new IllegalArgumentException(
                    "Category is required.");
        }

        if (book.getResourceUrl() == null || book.getResourceUrl().isBlank()) {
            throw new IllegalArgumentException(
                    "Resource URL is required.");
        }
    }
}
