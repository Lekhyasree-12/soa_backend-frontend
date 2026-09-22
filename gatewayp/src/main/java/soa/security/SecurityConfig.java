package soa.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {

    @Autowired
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http.csrf(csrf -> csrf.disable())

            .authorizeHttpRequests(auth -> auth

                // Public APIs
                .requestMatchers("/auth/signup", "/auth/login").permitAll()

                // EMPLOYEE + ADMIN (View)
                .requestMatchers(HttpMethod.GET,
                        "/categories/**",
                        "/expenses/**",
                        "/reports/**",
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

                // ADMIN ONLY - Users
                .requestMatchers(HttpMethod.PUT, "/auth/update/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/auth/delete/**").hasRole("ADMIN")

                .anyRequest().authenticated()
            )

            .addFilterBefore(jwtAuthenticationFilter,
                    UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}