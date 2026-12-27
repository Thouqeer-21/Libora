
package com.digitallibrary;

import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

@Controller
public class HomeController {

    // Home page
    @GetMapping("/")
    public String home() {
        return "index";
    }

    // Computer Science
    @GetMapping("/categories/computer-science")
    public String computerScience(Model model) {
        return renderCategory(
                model,
                "computer-science",
                "Computer Science",
                "🖥️",
                "SOFTWARE & COMPUTING",
                "Explore programming fundamentals, algorithms, software architecture, and core computing concepts.",
                List.of(
                        "Data Structures & Algorithms",
                        "Operating Systems",
                        "Database Management Systems",
                        "Computer Networks",
                        "Object-Oriented Programming",
                        "Software Engineering"
                )
        );
    }

    // Electrical Engineering
    @GetMapping("/categories/electrical")
    public String electrical(Model model) {
        return renderCategory(
                model,
                "electrical",
                "Electrical Engineering",
                "⚡",
                "CIRCUITS & POWER SYSTEMS",
                "Study electrical circuits, digital electronics, control systems, and power engineering principles.",
                List.of(
                        "Circuit Theory & Analysis",
                        "Digital Electronics",
                        "Analog Electronics",
                        "Power Systems",
                        "Control Systems",
                        "Signals & Systems"
                )
        );
    }

    // Mechanical Engineering
    @GetMapping("/categories/mechanical")
    public String mechanical(Model model) {
        return renderCategory(
                model,
                "mechanical",
                "Mechanical Engineering",
                "🛠️",
                "MACHINES & THERMODYNAMICS",
                "Build strong foundations in mechanics, thermodynamics, fluid dynamics, and machine design.",
                List.of(
                        "Engineering Mechanics",
                        "Thermodynamics",
                        "Fluid Mechanics",
                        "Strength of Materials",
                        "Machine Design",
                        "Manufacturing Processes"
                )
        );
    }

    // Civil Engineering
    @GetMapping("/categories/civil")
    public String civil(Model model) {
        return renderCategory(
                model,
                "civil",
                "Civil Engineering",
                "🏗️",
                "STRUCTURES & INFRASTRUCTURE",
                "Learn structural analysis, construction materials, geotechnics, and sustainable infrastructure design.",
                List.of(
                        "Structural Analysis",
                        "Concrete & Steel Design",
                        "Geotechnical Engineering",
                        "Surveying & Geomatics",
                        "Transportation Engineering",
                        "Hydrology & Hydraulics"
                )
        );
    }

    private String renderCategory(
            Model model,
            String slug,
            String title,
            String icon,
            String tagline,
            String description,
            List<String> subjects) {
        model.addAttribute("categorySlug", slug);
        model.addAttribute("categoryTitle", title);
        model.addAttribute("categoryIcon", icon);
        model.addAttribute("categoryTagline", tagline);
        model.addAttribute("categoryDescription", description);
        model.addAttribute("subjects", subjects);
        return "category";
    }

    @GetMapping("/student-dashboard")
    public String studentDashboard(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        String role = session != null ? (String) session.getAttribute("userRole") : null;

        if (role == null) {
            return "redirect:/login";
        }

        if (role.equals("ADMIN")) {
            return "redirect:/admin-dashboard";
        }

        if (!role.equals("STUDENT")) {
            return "redirect:/";
        }

        return "student-dashboard";
    }

    @GetMapping("/student-library")
    @PreAuthorize("hasAnyRole('STUDENT', 'UPLOADER')")
    public String studentLibrary(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        String role = session != null ? (String) session.getAttribute("userRole") : null;

        if (role == null) {
            return "redirect:/login";
        }

        if (role.equals("ADMIN")) {
            return "redirect:/admin-dashboard";
        }

        if (!role.equals("STUDENT") && !role.equals("UPLOADER")) {
            return "redirect:/";
        }

        return "student-library";
    }

    @GetMapping("/admin-dashboard")
    public String adminDashboard(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        String role = session != null ? (String) session.getAttribute("userRole") : null;

        if (role == null) {
            return "redirect:/login";
        }

        if (!role.equals("ADMIN")) {
            return "redirect:/student-dashboard";
        }

        return "admin-dashboard";
    }

    @GetMapping("/logout")
    public String logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return "redirect:/login";
    }
}
