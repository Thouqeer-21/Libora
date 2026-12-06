
package com.digitallibrary.controller;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
@PreAuthorize("hasRole('ADMIN')")
public class AdminResourcePageController {

    @GetMapping("/add-resource")
    public String showAddResourcePage() {
        return "add-resource";
    }

    @GetMapping("/manage-resources")
    public String showManageResourcesPage() {
        return "manage-resources";
    }
}
