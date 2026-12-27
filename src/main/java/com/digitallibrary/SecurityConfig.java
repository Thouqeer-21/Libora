
package com.digitallibrary;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        config.setAllowedOriginPatterns(
                List.of("http://localhost:*", "http://127.0.0.1:*")
        );

        config.setAllowedMethods(
                List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
        );

        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", config);

        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository securityContextRepository) throws Exception {

        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .securityContext(ctx ->
                    ctx.securityContextRepository(securityContextRepository))
            .sessionManagement(sm ->
                    sm.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .exceptionHandling(ex -> ex

                .authenticationEntryPoint((request, response, authException) -> {

                    if (request.getRequestURI().startsWith("/api/")) {
                        response.setStatus(HttpStatus.UNAUTHORIZED.value());
                        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

                        response.getWriter().write(
                                "{\"message\":\"Authentication required. Please log in.\"}"
                        );
                    } else {
                        String redirect = URLEncoder.encode(
                                request.getRequestURI(),
                                StandardCharsets.UTF_8
                        );

                        response.sendRedirect("/login?redirect=" + redirect);
                    }
                })

                .accessDeniedHandler((request, response, accessDeniedException) -> {

                    if (request.getRequestURI().startsWith("/api/")) {
                        response.setStatus(HttpStatus.FORBIDDEN.value());
                        response.setContentType(MediaType.APPLICATION_JSON_VALUE);

                        response.getWriter().write(
                                "{\"message\":\"You do not have permission to perform this action.\"}"
                        );
                    } else {
                        response.sendError(HttpStatus.FORBIDDEN.value());
                    }
                })
            )

            .authorizeHttpRequests(auth -> auth

                // Public frontend pages and static resources
                .requestMatchers(
                        "/",
                        "/library",
                        "/contribute",
                        "/admin",
                        "/categories/**",
                        "/books/**",
                        "/login",
                        "/register",
                        "/error",
                        "/css/**",
                        "/js/**",
                        "/images/**",
                        "/uploads/**"
                ).permitAll()

                // Public authentication endpoints
                .requestMatchers(
                        "/api/users/register",
                        "/api/users/login",
                        "/api/users/logout",
                        "/api/users/me"
                ).permitAll()

                // Public book search, filtering and pagination endpoints
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/books/search/title",
                        "/api/books/search/author",
                        "/api/books/filter/category",
                        "/api/books/page"
                ).permitAll()

                // Admin-only book endpoints
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/books/pending",
                        "/api/books/all"
                ).hasRole("ADMIN")

                // Authenticated user's own books
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/books/my"
                ).authenticated()

                // Other public book GET endpoints
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/books",
                        "/api/books/search",
                        "/api/books/stats",
                        "/api/books/*"
                ).permitAll()

                // Book creation and upload
                .requestMatchers(
                        HttpMethod.POST,
                        "/api/books",
                        "/api/books/upload"
                ).hasAnyRole("STUDENT", "UPLOADER", "ADMIN")

                // Book update
                .requestMatchers(
                        HttpMethod.PUT,
                        "/api/books/*"
                ).hasAnyRole("STUDENT", "UPLOADER", "ADMIN")

                // Book deletion
                .requestMatchers(
                        HttpMethod.DELETE,
                        "/api/books/*"
                ).hasAnyRole("STUDENT", "UPLOADER", "ADMIN")

                // Admin approval and rejection
                .requestMatchers(
                        HttpMethod.PATCH,
                        "/api/books/*/approve",
                        "/api/books/*/reject"
                ).hasRole("ADMIN")

                // Admin borrow records
                .requestMatchers(
                        HttpMethod.GET,
                        "/api/borrows/all"
                ).hasRole("ADMIN")

                // Borrow operations
                .requestMatchers(
                        "/api/borrows/**"
                ).hasAnyRole("STUDENT", "UPLOADER", "ADMIN")

                // Admin management
                .requestMatchers(
                        "/api/admin/**"
                ).hasRole("ADMIN")

                .anyRequest().authenticated()
            );

        return http.build();
    }
}
