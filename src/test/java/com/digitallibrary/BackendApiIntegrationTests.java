
package com.digitallibrary;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.transaction.support.TransactionTemplate;

import com.digitallibrary.repository.BorrowRecordRepository;
import com.digitallibrary.repository.UserRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class BackendApiIntegrationTests {

    @LocalServerPort
    private int port;

    @Autowired
    private BookRepository bookRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BorrowRecordRepository borrowRecordRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private final ObjectMapper mapper = new ObjectMapper();
    private final List<Long> createdBookIds = new ArrayList<>();
    private final List<Long> createdUserIds = new ArrayList<>();
    private final List<Path> uploadedFiles = new ArrayList<>();

    @AfterEach
    void cleanup() throws Exception {
        transactionTemplate.executeWithoutResult(status -> {
            for (Long bookId : createdBookIds) {
                borrowRecordRepository.deleteByBookId(bookId);
                bookRepository.deleteById(bookId);
            }
            for (Long userId : createdUserIds) {
                userRepository.deleteById(userId);
            }
        });

        createdBookIds.clear();
        createdUserIds.clear();

        for (Path p : uploadedFiles) {
            Files.deleteIfExists(p);
        }
        uploadedFiles.clear();
    }

    private String url(String path) {
        return "http://localhost:" + port + path;
    }

    private HttpClient newClient() {
        return HttpClient.newBuilder()
                .cookieHandler(new CookieManager())
                .build();
    }

    private HttpResponse<String> sendJson(
            HttpClient client, String method, String path, Object body) throws Exception {

        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(url(path)))
                .header("Content-Type", "application/json");

        if (body != null) {
            builder.method(method,
                    HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        } else {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        }

        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> sendMultipartPdf(
            HttpClient client, String path, String filename, byte[] bytes) throws Exception {

        String boundary = "----LiboraBoundary" + System.nanoTime();

        byte[] header = ("--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n"
                + "Content-Type: application/pdf\r\n\r\n").getBytes(StandardCharsets.UTF_8);

        byte[] footer = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);

        byte[] payload = new byte[header.length + bytes.length + footer.length];

        System.arraycopy(header, 0, payload, 0, header.length);
        System.arraycopy(bytes, 0, payload, header.length, bytes.length);
        System.arraycopy(footer, 0, payload, header.length + bytes.length, footer.length);

        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url(path)))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(payload))
                .build();

        return client.send(req, HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void fullBackendAuthApprovalPdfAndBorrowWorkflow() throws Exception {

        HttpClient anonClient = newClient();
        HttpClient studentClient = newClient();
        HttpClient otherStudentClient = newClient();
        HttpClient adminClient = newClient();

        // 1. Anonymous protection checks
        assertEquals(401,
                sendJson(anonClient, "POST", "/api/books", Map.of("title", "X")).statusCode());

        assertEquals(401,
                sendJson(anonClient, "GET", "/api/books/pending", null).statusCode());

        assertEquals(401,
                sendJson(anonClient, "POST", "/api/borrows/1", null).statusCode());

        assertEquals(401,
                sendJson(anonClient, "GET", "/api/users/me", null).statusCode());

        // 2. Register student + validation checks
        String suffix = String.valueOf(System.nanoTime());
        String studentEmail = "student_" + suffix + "@libora.edu";
        String otherEmail = "other_" + suffix + "@libora.edu";

        HttpResponse<String> badReg = sendJson(studentClient, "POST", "/api/users/register", Map.of(
                "name", "Test",
                "email", "not-an-email",
                "password", "123"
        ));

        assertEquals(400, badReg.statusCode());

        HttpResponse<String> regResp = sendJson(studentClient, "POST", "/api/users/register", Map.of(
                "name", "Backend Tester",
                "email", studentEmail,
                "password", "Secret123"
        ));

        assertEquals(201, regResp.statusCode());

        JsonNode regJson = mapper.readTree(regResp.body());
        createdUserIds.add(regJson.get("id").asLong());

        assertEquals("STUDENT", regJson.get("role").asText());
        assertFalse(regJson.has("password"));

        // Duplicate email check
        assertEquals(400, sendJson(studentClient, "POST", "/api/users/register", Map.of(
                "name", "Dup",
                "email", studentEmail,
                "password", "Secret123"
        )).statusCode());

        // Register second student
        HttpResponse<String> reg2 = sendJson(otherStudentClient, "POST", "/api/users/register", Map.of(
                "name", "Other Student",
                "email", otherEmail,
                "password", "Secret123"
        ));

        assertEquals(201, reg2.statusCode());
        createdUserIds.add(mapper.readTree(reg2.body()).get("id").asLong());

        // 3. Login + session check
        assertEquals(401, sendJson(studentClient, "POST", "/api/users/login", Map.of(
                "email", studentEmail,
                "password", "WrongPass"
        )).statusCode());

        HttpResponse<String> loginResp = sendJson(studentClient, "POST", "/api/users/login", Map.of(
                "email", studentEmail,
                "password", "Secret123"
        ));

        assertEquals(200, loginResp.statusCode());
        assertEquals(200, sendJson(studentClient, "GET", "/api/users/me", null).statusCode());

        assertEquals(200, sendJson(otherStudentClient, "POST", "/api/users/login", Map.of(
                "email", otherEmail,
                "password", "Secret123"
        )).statusCode());

        // 4. Student cannot access Admin endpoints
        assertEquals(403,
                sendJson(studentClient, "GET", "/api/books/pending", null).statusCode());

        assertEquals(403,
                sendJson(studentClient, "GET", "/api/admin/users", null).statusCode());

        // 5. PDF upload validation & valid upload
        assertEquals(400, sendMultipartPdf(
                studentClient,
                "/api/books/upload",
                "notes.txt",
                "plain text".getBytes(StandardCharsets.UTF_8)
        ).statusCode());

        byte[] validPdf = "%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF"
                .getBytes(StandardCharsets.UTF_8);

        HttpResponse<String> uploadResp = sendMultipartPdf(
                studentClient, "/api/books/upload", "os-notes.pdf", validPdf);

        assertEquals(201, uploadResp.statusCode());

        JsonNode uploadJson = mapper.readTree(uploadResp.body());
        String pdfUrl = uploadJson.get("url").asText();

        uploadedFiles.add(Paths.get(
                "uploads", uploadJson.get("filename").asText()).toAbsolutePath());

        assertEquals(200, sendJson(anonClient, "GET", pdfUrl, null).statusCode());

        // 6. Student submits book -> PENDING, hidden publicly, visible in /my
        String uniqueTitle = "Distributed Systems " + suffix;

        HttpResponse<String> createResp = sendJson(studentClient, "POST", "/api/books", Map.of(
                "title", uniqueTitle,
                "author", "Tanenbaum",
                "category", "Computer Science",
                "resourceUrl", pdfUrl,
                "description", "Core distributed systems concepts"
        ));

        assertEquals(201, createResp.statusCode());

        JsonNode createdBook = mapper.readTree(createResp.body());
        long bookId = createdBook.get("id").asLong();

        createdBookIds.add(bookId);

        assertEquals("PENDING", createdBook.get("status").asText());

        // Public search hides PENDING book
        HttpResponse<String> searchBefore = sendJson(
                anonClient, "GET", "/api/books/search?keyword=" + suffix, null);

        assertEquals(200, searchBefore.statusCode());
        assertEquals(0, mapper.readTree(searchBefore.body()).size());

        // Student cannot borrow PENDING book
        HttpResponse<String> pendingBorrowResp = sendJson(
                studentClient, "POST", "/api/borrows/" + bookId, null);

        assertEquals(
                409,
                pendingBorrowResp.statusCode(),
                "Expected 409 Conflict when borrowing a PENDING book, but received "
                        + pendingBorrowResp.statusCode()
                        + ". Response body: "
                        + pendingBorrowResp.body()
        );

        // Other student cannot update/delete this book
        assertEquals(403, sendJson(otherStudentClient, "PUT", "/api/books/" + bookId, Map.of(
                "title", "Hijack",
                "author", "Unauthorized Tester",
                "category", "Computer Science",
                "resourceUrl", pdfUrl
        )).statusCode());

        assertEquals(403,
                sendJson(otherStudentClient, "DELETE", "/api/books/" + bookId, null).statusCode());

        // 7. Admin login & approval workflow
        assertEquals(200, sendJson(adminClient, "POST", "/api/users/login", Map.of(
                "email", "admin@libora.edu",
                "password", "Admin@123"
        )).statusCode());

        HttpResponse<String> pendingResp = sendJson(
                adminClient, "GET", "/api/books/pending", null);

        assertEquals(200, pendingResp.statusCode());
        assertTrue(pendingResp.body().contains(uniqueTitle));

        HttpResponse<String> approveResp = sendJson(
                adminClient, "PATCH", "/api/books/" + bookId + "/approve", null);

        assertEquals(200, approveResp.statusCode());
        assertEquals("APPROVED", mapper.readTree(approveResp.body()).get("status").asText());

        // Now public search & stats include it
        HttpResponse<String> searchAfter = sendJson(
                anonClient, "GET", "/api/books/search?keyword=" + suffix, null);

        assertEquals(200, searchAfter.statusCode());
        assertEquals(1, mapper.readTree(searchAfter.body()).size());

        HttpResponse<String> statsResp = sendJson(
                anonClient, "GET", "/api/books/stats", null);

        assertEquals(200, statsResp.statusCode());
        assertTrue(mapper.readTree(statsResp.body()).get("totalApproved").asInt() >= 1);

        // 8. Borrow & Return workflow
        HttpResponse<String> borrowResp = sendJson(
                studentClient, "POST", "/api/borrows/" + bookId, null);

        assertEquals(201, borrowResp.statusCode());

        JsonNode borrowJson = mapper.readTree(borrowResp.body());
        long borrowId = borrowJson.get("id").asLong();

        assertEquals("BORROWED", borrowJson.get("status").asText());
        assertNotNull(borrowJson.get("dueDate").asText());

        // Duplicate borrow blocked
        assertEquals(409,
                sendJson(studentClient, "POST", "/api/borrows/" + bookId, null).statusCode());

        // Other student cannot return someone else's borrow
        assertEquals(403, sendJson(
                otherStudentClient,
                "PATCH",
                "/api/borrows/" + borrowId + "/return",
                null
        ).statusCode());

        // Owner returns borrow
        HttpResponse<String> returnResp = sendJson(
                studentClient, "PATCH", "/api/borrows/" + borrowId + "/return", null);

        assertEquals(200, returnResp.statusCode());
        assertEquals("RETURNED", mapper.readTree(returnResp.body()).get("status").asText());

        // Admin sees borrow records
        HttpResponse<String> allBorrows = sendJson(
                adminClient, "GET", "/api/borrows/all", null);

        assertEquals(200, allBorrows.statusCode());
        assertTrue(allBorrows.body().contains(uniqueTitle));

        // 9. Admin role management
        long studentId = regJson.get("id").asLong();

        HttpResponse<String> promoteResp = sendJson(
                adminClient,
                "PATCH",
                "/api/admin/users/" + studentId + "/role",
                Map.of("role", "UPLOADER")
        );

        assertEquals(200, promoteResp.statusCode());
        assertEquals("UPLOADER", mapper.readTree(promoteResp.body()).get("role").asText());

        // 10. Logout clears session
        assertEquals(200,
                sendJson(studentClient, "POST", "/api/users/logout", null).statusCode());

        assertEquals(401,
                sendJson(studentClient, "GET", "/api/users/me", null).statusCode());
    }
}
