
package com.digitallibrary.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class AdminResourcePageController {

    @GetMapping("/add-resource")
    @PreAuthorize("hasAnyRole('STUDENT', 'ADMIN')")
    public String showAddResourcePage() {
        return "add-resource";
    }

    @GetMapping("/manage-resources")
    @PreAuthorize("hasRole('ADMIN')")
    public String showManageResourcesPage() {
        return "manage-resources";
    }
}
