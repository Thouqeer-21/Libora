package com.digitallibrary.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.digitallibrary.User;
import com.digitallibrary.repository.UserRepository;

@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

   @Bean
public CommandLineRunner seedDefaultAdmin(
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        @Value("${app.admin.name:Libora Admin}") String adminName,
        @Value("${app.admin.email:admin@libora.edu}") String adminEmail,
        @Value("${app.admin.password}") String adminPassword) {

    return args -> {
       String normalizedEmail = adminEmail.trim().toLowerCase(java.util.Locale.ROOT);

        if (!userRepository.existsByEmail(normalizedEmail)) {
            User admin = new User();
            admin.setName(adminName.trim());
            admin.setEmail(normalizedEmail);
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setRole("ADMIN");

            userRepository.save(admin);

            log.info("Seeded default ADMIN user: {}", normalizedEmail);
        }
    };
}
}
