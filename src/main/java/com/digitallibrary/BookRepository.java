
package com.digitallibrary;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BookRepository extends JpaRepository<Book, Long> {

    // Search books by title
    List<Book> findByTitleContainingIgnoreCase(String title);

    // Search books by author
    List<Book> findByAuthorContainingIgnoreCase(String author);

    // Filter books by category
    List<Book> findByCategoryIgnoreCase(String category);

}
