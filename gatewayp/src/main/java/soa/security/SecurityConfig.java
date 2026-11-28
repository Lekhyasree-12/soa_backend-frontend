package soa.security;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

    @Autowired
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http.csrf(csrf -> csrf.disable())
            .cors(Customizer.withDefaults())

            .authorizeHttpRequests(auth -> auth

                // CORS Preflight
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                // Public APIs
                .requestMatchers("/auth/signup", "/auth/login").permitAll()

                // ADMIN ONLY - Employee Spending Analytics (must precede general /budgets/** GET rule)
                .requestMatchers(HttpMethod.GET, "/budgets/analysis/employees/**").hasRole("ADMIN")

                // EMPLOYEE + ADMIN (View)
                .requestMatchers(HttpMethod.GET,
                        "/categories/**",
                        "/expenses/**",
                        "/reports/**",
                        "/budgets/**",
                        "/auth/user/**")
                .hasAnyRole("EMPLOYEE", "ADMIN")

                // EMPLOYEE + ADMIN (Add Expense)
                .requestMatchers(HttpMethod.POST, "/expenses/add")
                .hasAnyRole("EMPLOYEE", "ADMIN")

                // ADMIN ONLY - Categories
                .requestMatchers(HttpMethod.POST, "/categories/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/categories/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/categories/**").hasRole("ADMIN")

                // ADMIN ONLY - Expenses
                .requestMatchers(HttpMethod.PUT, "/expenses/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/expenses/**").hasRole("ADMIN")

                // ADMIN ONLY - Reports
                .requestMatchers(HttpMethod.POST, "/reports/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/reports/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/reports/**").hasRole("ADMIN")

                // ADMIN ONLY - Budgets
                .requestMatchers(HttpMethod.POST, "/budgets/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/budgets/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/budgets/**").hasRole("ADMIN")

                // ADMIN ONLY - Users
                .requestMatchers(HttpMethod.PUT, "/auth/update/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/auth/delete/**").hasRole("ADMIN")

                .anyRequest().authenticated()
            )

            .addFilterBefore(jwtAuthenticationFilter,
                    UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of("*"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}