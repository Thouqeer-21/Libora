
package com.digitallibrary.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class AdminResourcePageController {

    @GetMapping("/add-resource")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER', 'ADMIN')")
    public String showAddResourcePage() {
        return "add-resource";
    }

    @GetMapping("/uploader-dashboard")
    @PreAuthorize("hasRole('UPLOADER')")
    public String showUploaderDashboardPage() {
        return "uploader-dashboard";
    }

    @GetMapping("/my-submissions")
    @PreAuthorize("hasRole('UPLOADER')")
    public String showMySubmissionsPage() {
        return "my-submissions";
    }

    @GetMapping("/manage-resources")
    @PreAuthorize("hasRole('ADMIN')")
    public String showManageResourcesPage() {
        return "manage-resources";
    }

    @GetMapping("/manage-users")
    @PreAuthorize("hasRole('ADMIN')")
    public String showManageUsersPage() {
        return "manage-users";
    }

    @GetMapping("/manage-categories")
    @PreAuthorize("hasRole('ADMIN')")
    public String showManageCategoriesPage() {
        return "manage-categories";
    }
}
