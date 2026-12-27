package com.digitallibrary;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import com.digitallibrary.repository.BorrowRecordRepository;

@ExtendWith(MockitoExtension.class)
class BookServiceTest {

    @Mock
    private BookRepository bookRepository;

    @Mock
    private BorrowRecordRepository borrowRecordRepository;

    @InjectMocks
    private BookService bookService;

    @Test
    void getBooksWithPaginationDelegatesWithRequestedPageAndSort() {
        Book book = new Book();
        book.setTitle("Algorithms");
        Page<Book> expected = new PageImpl<>(List.of(book));
        when(bookRepository.findApprovedBooks(any(Pageable.class))).thenReturn(expected);

        Page<Book> result = bookService.getBooksWithPagination(1, 10, "title", "asc");

        assertEquals(expected, result);
        ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
        verify(bookRepository).findApprovedBooks(captor.capture());
        Pageable pageable = captor.getValue();
        assertEquals(1, pageable.getPageNumber());
        assertEquals(10, pageable.getPageSize());
        assertEquals(Sort.Direction.ASC, pageable.getSort().getOrderFor("title").getDirection());
    }

    @Test
    void getBooksWithPaginationRejectsNegativePage() {
        assertThrows(
                IllegalArgumentException.class,
                () -> bookService.getBooksWithPagination(-1, 5, "title", "asc")
        );
    }

    @Test
    void getBooksWithPaginationRejectsOutOfRangePageSize() {
        assertThrows(
                IllegalArgumentException.class,
                () -> bookService.getBooksWithPagination(0, 0, "title", "asc")
        );
        assertThrows(
                IllegalArgumentException.class,
                () -> bookService.getBooksWithPagination(0, 51, "title", "asc")
        );
    }

    @Test
    void getBooksWithPaginationRejectsDisallowedSortField() {
        assertThrows(
                IllegalArgumentException.class,
                () -> bookService.getBooksWithPagination(0, 5, "status", "asc")
        );
    }

    @Test
    void getBooksWithPaginationRejectsInvalidDirection() {
        assertThrows(
                IllegalArgumentException.class,
                () -> bookService.getBooksWithPagination(0, 5, "title", "invalid")
        );
    }

    @Test
    void searchByTitleTrimsAndDelegatesToRepository() {
        Book book = new Book();
        book.setTitle("Algorithms");
        when(bookRepository.searchApprovedByTitle("Algo")).thenReturn(List.of(book));

        List<Book> result = bookService.searchByTitle("  Algo  ");

        assertEquals(List.of(book), result);
        verify(bookRepository).searchApprovedByTitle("Algo");
    }

    @Test
    void searchByTitleReturnsEmptyForBlankInput() {
        assertTrue(bookService.searchByTitle("   ").isEmpty());
        assertTrue(bookService.searchByTitle(null).isEmpty());
        verifyNoInteractions(bookRepository);
    }

    @Test
    void searchByAuthorTrimsAndDelegatesToRepository() {
        Book book = new Book();
        book.setAuthor("Tanenbaum");
        when(bookRepository.searchApprovedByAuthor("Tanenbaum")).thenReturn(List.of(book));

        List<Book> result = bookService.searchByAuthor("  Tanenbaum ");

        assertEquals(List.of(book), result);
        verify(bookRepository).searchApprovedByAuthor("Tanenbaum");
    }

    @Test
    void searchByAuthorReturnsEmptyForBlankInput() {
        assertTrue(bookService.searchByAuthor("").isEmpty());
        assertTrue(bookService.searchByAuthor(null).isEmpty());
        verifyNoInteractions(bookRepository);
    }

    @Test
    void filterByCategoryReusesSearchBooksWithNullKeyword() {
        Book book = new Book();
        book.setCategory("Civil Engineering");
        when(bookRepository.searchBooks(null, "Civil Engineering")).thenReturn(List.of(book));

        List<Book> result = bookService.filterByCategory("  Civil Engineering ");

        assertEquals(List.of(book), result);
        verify(bookRepository).searchBooks(null, "Civil Engineering");
    }

    @Test
    void filterByCategoryReturnsEmptyForBlankInput() {
        assertTrue(bookService.filterByCategory("  ").isEmpty());
        assertTrue(bookService.filterByCategory(null).isEmpty());
        verifyNoInteractions(bookRepository);
    }
}
