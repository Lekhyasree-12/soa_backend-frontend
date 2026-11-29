package soa.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import soa.dto.SignupRequest;
import soa.entity.User;
import soa.repository.UserRepository;
import soa.security.JwtUtil;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtUtil jwtUtil;

    @InjectMocks
    private AuthService authService;

    @Test
    void signupRejectsWeakPassword() {
        SignupRequest request = new SignupRequest();
        request.setUsername("alex");
        request.setEmail("alex@company.com");
        request.setPassword("1234");
        request.setRole("EMPLOYEE");

        when(userRepository.findByEmail("alex@company.com")).thenReturn(Optional.empty());

        String result = authService.signup(request);

        assertTrue(result.startsWith("Weak password!"));
        verify(userRepository, never()).save(any());
    }

    @Test
    void signupAcceptsStrongPassword() {
        SignupRequest request = new SignupRequest();
        request.setUsername("alex");
        request.setEmail("alex@company.com");
        request.setPassword("SpendWise@2026");
        request.setRole("EMPLOYEE");

        when(userRepository.findByEmail("alex@company.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        String result = authService.signup(request);

        assertEquals("User Registered Successfully", result);
        verify(userRepository).save(any(User.class));
    }

    @Test
    void updateUserKeepsExistingPasswordWhenBlankAndRejectsWeakPassword() {
        User existing = new User();
        existing.setId(1L);
        existing.setUsername("alex");
        existing.setEmail("alex@company.com");
        existing.setPassword("OldPass@1");
        existing.setRole("EMPLOYEE");

        when(userRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User keepPasswordUpdate = new User();
        keepPasswordUpdate.setUsername("alex_updated");
        keepPasswordUpdate.setEmail("alex@company.com");
        keepPasswordUpdate.setPassword("");
        keepPasswordUpdate.setRole("ADMIN");

        User saved = authService.updateUser(1L, keepPasswordUpdate);
        assertEquals("OldPass@1", saved.getPassword());
        assertEquals("ADMIN", saved.getRole());

        User weakUpdate = new User();
        weakUpdate.setUsername("alex_updated");
        weakUpdate.setEmail("alex@company.com");
        weakUpdate.setPassword("weak");
        weakUpdate.setRole("ADMIN");

        assertThrows(IllegalArgumentException.class, () -> authService.updateUser(1L, weakUpdate));
    }
}
