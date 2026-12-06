package com.digitallibrary.dto;

import java.time.LocalDateTime;

import com.digitallibrary.Book;
import com.digitallibrary.BorrowRecord;

public record BorrowResponse(
    Long id,
    Long bookId,
    String bookTitle,
    String bookAuthor,
    String bookCategory,
    String resourceUrl,
    Long userId,
    String userName,
    String userEmail,
    String status,
    LocalDateTime borrowedAt,
    LocalDateTime dueDate,
    LocalDateTime returnedAt
) {
    public static BorrowResponse from(BorrowRecord record) {
        Book book = record.getBook();
        return new BorrowResponse(
            record.getId(),
            book.getId(),
            book.getTitle(),
            book.getAuthor(),
            book.getCategory(),
            book.getResourceUrl(),
            record.getUserId(),
            record.getUserName(),
            record.getUserEmail(),
            record.getStatus(),
            record.getBorrowedAt(),
            record.getDueDate(),
            record.getReturnedAt()
        );
    }
}
