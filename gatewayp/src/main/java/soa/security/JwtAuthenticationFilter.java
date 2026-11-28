package soa.security;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import io.jsonwebtoken.ExpiredJwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Autowired
    private JwtUtil jwtUtil;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");
        HttpServletRequest downstreamRequest = request;

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                String token = authHeader.substring(7).trim();

                jwtUtil.validateToken(token);

                String email = jwtUtil.extractEmail(token);
                String role = jwtUtil.extractRole(token);

                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(
                                email,
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role)));

                SecurityContextHolder.getContext().setAuthentication(authentication);
                downstreamRequest = new AuthenticatedHeaderRequestWrapper(request, email, role);

            } catch (ExpiredJwtException e) {

                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);

                response.getWriter().write(
                        "{"
                        + "\"status\":401,"
                        + "\"message\":\"Session Expired. Please login again.\","
                        + "\"timestamp\":\"" + LocalDateTime.now() + "\""
                        + "}"
                );
                return;

            } catch (Exception e) {

                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);

                response.getWriter().write(
                        "{"
                        + "\"status\":401,"
                        + "\"message\":\"Invalid Token. Please login again.\","
                        + "\"timestamp\":\"" + LocalDateTime.now() + "\""
                        + "}"
                );
                return;
            }
        }

        filterChain.doFilter(downstreamRequest, response);
    }

    private static class AuthenticatedHeaderRequestWrapper extends HttpServletRequestWrapper {

        private final String userEmail;
        private final String userRole;

        AuthenticatedHeaderRequestWrapper(HttpServletRequest request, String userEmail, String userRole) {
            super(request);
            this.userEmail = userEmail;
            this.userRole = userRole;
        }

        @Override
        public String getHeader(String name) {
            if ("X-User-Email".equalsIgnoreCase(name)) {
                return userEmail;
            }
            if ("X-User-Role".equalsIgnoreCase(name)) {
                return userRole;
            }
            return super.getHeader(name);
        }

        @Override
        public Enumeration<String> getHeaders(String name) {
            if ("X-User-Email".equalsIgnoreCase(name) && userEmail != null) {
                return Collections.enumeration(List.of(userEmail));
            }
            if ("X-User-Role".equalsIgnoreCase(name) && userRole != null) {
                return Collections.enumeration(List.of(userRole));
            }
            return super.getHeaders(name);
        }

        @Override
        public Enumeration<String> getHeaderNames() {
            Set<String> names = new LinkedHashSet<>(Collections.list(super.getHeaderNames()));
            if (userEmail != null) {
                names.add("X-User-Email");
            }
            if (userRole != null) {
                names.add("X-User-Role");
            }
            return Collections.enumeration(names);
        }
    }
}