package soa.service;

import java.util.Optional;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import soa.dto.AuthResponse;
import soa.dto.LoginRequest;
import soa.dto.SignupRequest;
import soa.entity.User;
import soa.repository.UserRepository;
import soa.security.JwtUtil;

@Service
public class AuthService {

    private static final Pattern STRONG_PASSWORD_PATTERN = Pattern.compile(
            "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9\\s])\\S{8,}$"
    );

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtUtil jwtUtil;

    // ================= SIGNUP =================
    public String signup(SignupRequest request) {

        // Check if email already exists
        if (userRepository.findByEmail(request.getEmail()).isPresent()) {
            return "Email already registered!";
        }

        if (!isStrongPassword(request.getPassword())) {
            return "Weak password! Password must be at least 8 characters and include uppercase, lowercase, number, and special character without spaces.";
        }

        User user = new User();
        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setPassword(request.getPassword());

        // Save Employee/Admin Role
        user.setRole(request.getRole());

        userRepository.save(user);

        return "User Registered Successfully";
    }

    // ================= LOGIN =================
    public AuthResponse login(LoginRequest request) {

        Optional<User> user = userRepository.findByEmail(request.getEmail());

        if (user.isPresent()
                && user.get().getPassword().equals(request.getPassword())) {

            // Generate JWT Token with Email and Role
            String token = jwtUtil.generateToken(
                    user.get().getEmail(),
                    user.get().getRole());

            return new AuthResponse(
                    token,
                    user.get().getRole(),
                    "Login Successful");
        }

        return new AuthResponse(
                null,
                null,
                "Invalid Email or Password");
    }

    // ================= GET USER =================
    public User getUserById(Long id) {

        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User Not Found"));
    }

    // ================= UPDATE USER =================
    public User updateUser(Long id, User updatedUser) {

        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User Not Found"));

        user.setUsername(updatedUser.getUsername());
        user.setEmail(updatedUser.getEmail());
        if (updatedUser.getPassword() != null && !updatedUser.getPassword().isEmpty()) {
            if (!isStrongPassword(updatedUser.getPassword())) {
                throw new IllegalArgumentException(
                        "Weak password! Password must be at least 8 characters and include uppercase, lowercase, number, and special character without spaces.");
            }
            user.setPassword(updatedUser.getPassword());
        }
        user.setRole(updatedUser.getRole());

        return userRepository.save(user);
    }

    public boolean isStrongPassword(String password) {
        return password != null && STRONG_PASSWORD_PATTERN.matcher(password).matches();
    }

    // ================= DELETE USER =================
    public void deleteUser(Long id) {

        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User Not Found"));

        userRepository.delete(user);
    }
}