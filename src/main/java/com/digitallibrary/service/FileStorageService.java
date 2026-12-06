package com.digitallibrary.service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileStorageService {

    public record UploadResult(String url, String storage, String filename) {
    }

    private final Path localUploadDir;
    private final String supabaseUrl;
    private final String supabaseKey;
    private final String supabaseBucket;
    private final HttpClient httpClient = HttpClient.newHttpClient();

    public FileStorageService(
            @Value("${app.upload.dir:uploads}") String uploadDir,
            @Value("${supabase.url:}") String supabaseUrl,
            @Value("${supabase.key:}") String supabaseKey,
            @Value("${supabase.bucket:libora-books}") String supabaseBucket) {
        this.localUploadDir = Paths.get(uploadDir).toAbsolutePath().normalize();
        this.supabaseUrl = supabaseUrl == null ? "" : trimTrailingSlash(supabaseUrl.trim());
        this.supabaseKey = supabaseKey == null ? "" : supabaseKey.trim();
        this.supabaseBucket = supabaseBucket == null || supabaseBucket.isBlank()
                ? "libora-books"
                : supabaseBucket.trim();
    }

    public UploadResult storePdf(MultipartFile file) throws IOException, InterruptedException {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Please select a PDF file to upload.");
        }

        String originalName = file.getOriginalFilename() == null ? "document.pdf" : file.getOriginalFilename();
        String safeBase = originalName.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeBase.toLowerCase().endsWith(".pdf")) {
            throw new IllegalArgumentException("Only PDF files (.pdf) are allowed.");
        }

        byte[] bytes = file.getBytes();
        if (bytes.length < 4 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F') {
            throw new IllegalArgumentException("Uploaded file is not a valid PDF document.");
        }

        String storedName = UUID.randomUUID() + "-" + safeBase;
        if (!supabaseUrl.isBlank() && !supabaseKey.isBlank()) {
            String publicUrl = uploadToSupabase(storedName, bytes);
            return new UploadResult(publicUrl, "supabase", storedName);
        }

        Files.createDirectories(localUploadDir);
        Path target = localUploadDir.resolve(storedName).normalize();
        if (!target.startsWith(localUploadDir)) {
            throw new IllegalArgumentException("Invalid file path.");
        }
        Files.write(target, bytes);
        return new UploadResult("/uploads/" + storedName, "local", storedName);
    }

    private String uploadToSupabase(String objectName, byte[] bytes) throws IOException, InterruptedException {
        String endpoint = supabaseUrl + "/storage/v1/object/" + supabaseBucket + "/" + objectName;
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(endpoint))
                .header("Authorization", "Bearer " + supabaseKey)
                .header("apikey", supabaseKey)
                .header("Content-Type", "application/pdf")
                .header("x-upsert", "true")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Supabase upload failed (HTTP " + response.statusCode() + ").");
        }
        return supabaseUrl + "/storage/v1/object/public/" + supabaseBucket + "/" + objectName;
    }

    private static String trimTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
