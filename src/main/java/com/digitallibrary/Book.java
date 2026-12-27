
package com.digitallibrary;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "books")
public class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Book title is required")
    @Size(
        min = 2,
        max = 150,
        message = "Title must be between 2 and 150 characters"
    )
    private String title;

    @NotBlank(message = "Author name is required")
    @Size(
        min = 2,
        max = 100,
        message = "Author name must be between 2 and 100 characters"
    )
    private String author;

    @Size(max = 1000, message = "Description cannot exceed 1000 characters")
    @Column(length = 1000)
    private String description;

    @NotBlank(message = "Book category is required")
    @Size(max = 100, message = "Category cannot exceed 100 characters")
    @Column(length = 100)
    private String category;

    @Pattern(
        regexp = "^(https?://[^\\s]+|/uploads/(?!.*(?:^|/)\\.\\.(?:/|$))[^\\s\\\\]+)?$",
        message = "Resource URL must be a valid HTTP/HTTPS URL or a local uploads path"
    )
    @Column(length = 1000)
    private String resourceUrl;

    // Approval and uploader information
    private String status = "PENDING";

    private Long uploadedByUserId;

    private String uploadedByName;

    @Size(max = 500, message = "Review note cannot exceed 500 characters")
    @Column(length = 500)
    private String reviewNote;

    private LocalDateTime createdAt = LocalDateTime.now();

    public Book() {
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getResourceUrl() {
        return resourceUrl;
    }

    public void setResourceUrl(String resourceUrl) {
        this.resourceUrl = resourceUrl;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Long getUploadedByUserId() {
        return uploadedByUserId;
    }

    public void setUploadedByUserId(Long uploadedByUserId) {
        this.uploadedByUserId = uploadedByUserId;
    }

    public String getUploadedByName() {
        return uploadedByName;
    }

    public void setUploadedByName(String uploadedByName) {
        this.uploadedByName = uploadedByName;
    }

    public String getReviewNote() {
        return reviewNote;
    }

    public void setReviewNote(String reviewNote) {
        this.reviewNote = reviewNote;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
