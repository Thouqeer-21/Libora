package com.digitallibrary;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.digitallibrary.service.FileStorageService;
import com.digitallibrary.service.UserService;

@WebMvcTest(BookController.class)
class BookControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BookService bookService;

    @MockitoBean
    private UserService userService;

    @MockitoBean
    private FileStorageService fileStorageService;

    private Book sampleBook(String title, String author, String category) {
        Book book = new Book();
        book.setTitle(title);
        book.setAuthor(author);
        book.setCategory(category);
        book.setResourceUrl("/uploads/sample.pdf");
        book.setStatus(BookService.STATUS_APPROVED);
        return book;
    }

    @Test
    void pageEndpointReturnsPaginatedBooksInsteadOfMatchingBookId() throws Exception {
        Book book = sampleBook("Algorithms", "CLRS", "Computer Science");
        Page<Book> pageResult = new PageImpl<>(
                List.of(book),
                PageRequest.of(0, 5, Sort.by(Sort.Direction.ASC, "title")),
                1
        );
        when(bookService.getBooksWithPagination(0, 5, "title", "asc"))
                .thenReturn(pageResult);

        mockMvc.perform(get("/api/books/page")
                        .param("page", "0")
                        .param("size", "5")
                        .param("sortBy", "title")
                        .param("direction", "asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].title").value("Algorithms"))
                .andExpect(jsonPath("$.content[0].author").value("CLRS"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.number").value(0))
                .andExpect(jsonPath("$.size").value(5));

        verify(bookService).getBooksWithPagination(0, 5, "title", "asc");
        verifyNoMoreInteractions(bookService);
    }

    @Test
    void pageEndpointUsesExpectedDefaults() throws Exception {
        Page<Book> emptyPage = new PageImpl<>(
                List.of(),
                PageRequest.of(0, 5, Sort.by(Sort.Direction.DESC, "id")),
                0
        );
        when(bookService.getBooksWithPagination(0, 5, "id", "desc"))
                .thenReturn(emptyPage);

        mockMvc.perform(get("/api/books/page"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(0));

        verify(bookService).getBooksWithPagination(0, 5, "id", "desc");
    }

    @Test
    void pageEndpointReturnsBadRequestForInvalidPaginationParams() throws Exception {
        when(bookService.getBooksWithPagination(-1, 5, "title", "asc"))
                .thenThrow(new IllegalArgumentException("Page number cannot be negative."));

        mockMvc.perform(get("/api/books/page")
                        .param("page", "-1")
                        .param("size", "5")
                        .param("sortBy", "title")
                        .param("direction", "asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Page number cannot be negative."));
    }

    @Test
    void bookByIdEndpointStillWorksForNumericIds() throws Exception {
        Book book = sampleBook("Operating Systems", "Silberschatz", "Computer Science");
        when(bookService.getBookById(eq(42L), any())).thenReturn(Optional.of(book));

        mockMvc.perform(get("/api/books/42"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Operating Systems"));

        verify(bookService).getBookById(eq(42L), any());
    }

    @Test
    void searchEndpointStillWorks() throws Exception {
        Book book = sampleBook("Computer Networks", "Tanenbaum", "Computer Science");
        when(bookService.searchBooks("Networks", "Computer Science"))
                .thenReturn(List.of(book));

        mockMvc.perform(get("/api/books/search")
                        .param("keyword", "Networks")
                        .param("category", "Computer Science"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Computer Networks"));

        verify(bookService).searchBooks("Networks", "Computer Science");
    }

    @Test
    void searchByTitleEndpointReturnsMatchingBooks() throws Exception {
        Book book = sampleBook("Data Structures", "Cormen", "Computer Science");
        when(bookService.searchByTitle("Data")).thenReturn(List.of(book));

        mockMvc.perform(get("/api/books/search/title")
                        .param("title", "Data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Data Structures"))
                .andExpect(jsonPath("$[0].author").value("Cormen"))
                .andExpect(jsonPath("$[0].category").value("Computer Science"))
                .andExpect(jsonPath("$[0].resourceUrl").value("/uploads/sample.pdf"));

        verify(bookService).searchByTitle("Data");
    }

    @Test
    void searchByAuthorEndpointReturnsMatchingBooks() throws Exception {
        Book book = sampleBook("Clean Code", "Robert Martin", "Computer Science");
        when(bookService.searchByAuthor("Martin")).thenReturn(List.of(book));

        mockMvc.perform(get("/api/books/search/author")
                        .param("author", "Martin"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Clean Code"))
                .andExpect(jsonPath("$[0].author").value("Robert Martin"))
                .andExpect(jsonPath("$[0].category").value("Computer Science"));

        verify(bookService).searchByAuthor("Martin");
    }

    @Test
    void filterByCategoryEndpointReturnsMatchingBooks() throws Exception {
        Book book = sampleBook("Thermodynamics", "Cengel", "Mechanical Engineering");
        when(bookService.filterByCategory("Mechanical Engineering"))
                .thenReturn(List.of(book));

        mockMvc.perform(get("/api/books/filter/category")
                        .param("category", "Mechanical Engineering"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Thermodynamics"))
                .andExpect(jsonPath("$[0].author").value("Cengel"))
                .andExpect(jsonPath("$[0].category").value("Mechanical Engineering"));

        verify(bookService).filterByCategory("Mechanical Engineering");
    }
}
