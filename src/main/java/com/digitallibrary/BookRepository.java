
package com.digitallibrary;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface BookRepository extends JpaRepository<Book, Long> {

    // Convert existing NULL statuses to PENDING without changing other statuses.
    @Modifying
    @Transactional
    @Query("""
        UPDATE Book b
        SET b.status = 'PENDING'
        WHERE b.status IS NULL
        """)
    int updateNullStatusesToPending();

    // Get only approved books for public users
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        ORDER BY b.id DESC
        """)
    List<Book> findApprovedBooks();

    // Search approved books by keyword and category
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        AND
        (:keyword IS NULL OR
            LOWER(b.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
            OR LOWER(b.author) LIKE LOWER(CONCAT('%', :keyword, '%')))
        AND
        (:category IS NULL OR
            LOWER(b.category) = LOWER(:category))
        ORDER BY b.id DESC
        """)
    List<Book> searchBooks(
        @Param("keyword") String keyword,
        @Param("category") String category
    );

    // Search approved books by title
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        AND LOWER(b.title) LIKE LOWER(CONCAT('%', :title, '%'))
        ORDER BY b.id DESC
        """)
    List<Book> searchApprovedByTitle(@Param("title") String title);

    // Search approved books by author
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        AND LOWER(b.author) LIKE LOWER(CONCAT('%', :author, '%'))
        ORDER BY b.id DESC
        """)
    List<Book> searchApprovedByAuthor(@Param("author") String author);

    // Filter approved books by category
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        AND LOWER(b.category) = LOWER(:category)
        ORDER BY b.id DESC
        """)
    List<Book> filterApprovedByCategory(@Param("category") String category);

    // Get approved books with pagination and sorting
    @Query("""
        SELECT b FROM Book b
        WHERE b.status = 'APPROVED'
        """)
    Page<Book> findApprovedBooks(Pageable pageable);

    // Get books by approval status (admin functionality)
    List<Book> findByStatusOrderByIdDesc(String status);

    // Get books uploaded by a particular user
    List<Book> findByUploadedByUserIdOrderByIdDesc(Long uploadedByUserId);

    // Get all books for admin
    List<Book> findAllByOrderByIdDesc();
}
