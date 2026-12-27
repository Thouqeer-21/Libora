
package com.digitallibrary.config;

import java.util.Locale;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.util.StringUtils;

import com.digitallibrary.BookRepository;
import com.digitallibrary.User;
import com.digitallibrary.repository.UserRepository;

@Configuration
public class DataInitializer {

    private static final Logger log =
            LoggerFactory.getLogger(DataInitializer.class);

    @Value("${app.admin.name:Libora Admin}")
    private String adminName;

    @Value("${app.admin.email:admin@libora.edu}")
    private String adminEmail;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Bean
    public CommandLineRunner initializeApplication(
            BookRepository bookRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        return args -> {

            // Migrate existing NULL book statuses to PENDING.
            int updatedBooks = bookRepository.updateNullStatusesToPending();

            if (updatedBooks > 0) {
                log.info(
                        "Migrated {} books with NULL status to PENDING.",
                        updatedBooks
                );
            }

            // Validate and normalize admin configuration.
            String normalizedEmail = adminEmail == null
                    ? ""
                    : adminEmail.trim().toLowerCase(Locale.ROOT);

            if (!StringUtils.hasText(adminPassword)) {
                throw new IllegalStateException(
                        "Admin password is missing. "
                                + "Configure LIBORA_ADMIN_PASSWORD."
                );
            }

            if (!StringUtils.hasText(normalizedEmail)) {
                throw new IllegalStateException(
                        "Admin email is missing. "
                                + "Configure LIBORA_ADMIN_EMAIL."
                );
            }

            if (!StringUtils.hasText(adminName)) {
                throw new IllegalStateException(
                        "Admin name is missing. "
                                + "Configure LIBORA_ADMIN_NAME."
                );
            }

            // Create the admin only if the account does not exist.
            if (!userRepository.existsByEmail(normalizedEmail)) {

                User admin = new User();
                admin.setName(adminName.trim());
                admin.setEmail(normalizedEmail);
                admin.setPassword(passwordEncoder.encode(adminPassword));
                admin.setRole("ADMIN");

                userRepository.save(admin);

                log.info(
                        "Seeded default ADMIN user: {}",
                        normalizedEmail
                );
            }
        };
    }
}
