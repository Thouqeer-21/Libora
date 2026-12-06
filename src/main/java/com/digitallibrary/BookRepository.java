
package com.digitallibrary;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookRepository extends JpaRepository<Book, Long> {

    @Query("""
        SELECT b FROM Book b
        WHERE (b.status = 'APPROVED' OR b.status IS NULL)
        ORDER BY b.id DESC
        """)
    List<Book> findApprovedBooks();

    @Query("""
        SELECT b FROM Book b
        WHERE
        (b.status = 'APPROVED' OR b.status IS NULL)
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

    List<Book> findByStatusOrderByIdDesc(String status);

    List<Book> findByUploadedByUserIdOrderByIdDesc(Long uploadedByUserId);

    List<Book> findAllByOrderByIdDesc();
}
