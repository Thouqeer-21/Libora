package com.digitallibrary.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import com.digitallibrary.Book;
import com.digitallibrary.BookRepository;
import com.digitallibrary.BookService;
import com.digitallibrary.BorrowRecord;
import com.digitallibrary.User;
import com.digitallibrary.repository.BorrowRecordRepository;

@Service
public class BorrowService {

    public static final String STATUS_BORROWED = "BORROWED";
    public static final String STATUS_RETURNED = "RETURNED";
    private static final int DEFAULT_BORROW_DAYS = 14;

    private final BorrowRecordRepository borrowRecordRepository;
    private final BookRepository bookRepository;

    public BorrowService(
            BorrowRecordRepository borrowRecordRepository,
            BookRepository bookRepository) {
        this.borrowRecordRepository = borrowRecordRepository;
        this.bookRepository = bookRepository;
    }

    public Optional<BorrowRecord> borrowBook(Long bookId, User borrower) {
        Optional<Book> bookOpt = bookRepository.findById(bookId);
        if (bookOpt.isEmpty()) {
            return Optional.empty();
        }

        Book book = bookOpt.get();
        if (book.getStatus() != null && !BookService.STATUS_APPROVED.equalsIgnoreCase(book.getStatus())) {
            throw new IllegalStateException("Only approved resources can be borrowed.");
        }

        if (borrowRecordRepository.existsByUserIdAndBookIdAndStatus(
                borrower.getId(), bookId, STATUS_BORROWED)) {
            throw new IllegalStateException("You have already borrowed this resource.");
        }

        LocalDateTime now = LocalDateTime.now();
        BorrowRecord record = new BorrowRecord();
        record.setBook(book);
        record.setUserId(borrower.getId());
        record.setUserName(borrower.getName());
        record.setUserEmail(borrower.getEmail());
        record.setStatus(STATUS_BORROWED);
        record.setBorrowedAt(now);
        record.setDueDate(now.plusDays(DEFAULT_BORROW_DAYS));

        return Optional.of(borrowRecordRepository.save(record));
    }

    public Optional<BorrowRecord> returnBook(Long borrowId, User actor) {
        return borrowRecordRepository.findById(borrowId).map(record -> {
            boolean isAdmin = actor != null && "ADMIN".equalsIgnoreCase(actor.getRole());
            boolean isOwner = actor != null && record.getUserId() != null
                    && record.getUserId().equals(actor.getId());
            if (!isAdmin && !isOwner) {
                throw new AccessDeniedException("You can only return your own borrowed resources.");
            }
            if (STATUS_RETURNED.equalsIgnoreCase(record.getStatus())) {
                throw new IllegalStateException("This resource has already been returned.");
            }
            record.setStatus(STATUS_RETURNED);
            record.setReturnedAt(LocalDateTime.now());
            return borrowRecordRepository.save(record);
        });
    }

    public List<BorrowRecord> getMyBorrows(Long userId) {
        return borrowRecordRepository.findByUserIdOrderByIdDesc(userId);
    }

    public List<BorrowRecord> getAllBorrows() {
        return borrowRecordRepository.findAllByOrderByIdDesc();
    }
}
