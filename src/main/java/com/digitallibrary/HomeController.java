
package com.digitallibrary;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class HomeController {

    // Home page
    @GetMapping("/")
    public String home() {
        return "index";
    }

    // Computer Science
    @GetMapping("/categories/computer-science")
    public String computerScience() {
        return "computer-science";
    }

    // Electrical Engineering
    @GetMapping("/categories/electrical")
    public String electrical() {
        return "electrical";
    }

    // Mechanical Engineering
    @GetMapping("/categories/mechanical")
    public String mechanical() {
        return "mechanical";
    }

    // Civil Engineering
    @GetMapping("/categories/civil")
    public String civil() {
        return "civil";
    }

    // Student Resource Library
    @GetMapping("/student-library")
    @PreAuthorize("hasRole('STUDENT')")
    public String studentLibrary() {
        return "student-library";
    }
}
