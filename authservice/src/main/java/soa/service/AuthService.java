package soa.service;

import java.util.Optional;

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

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtUtil jwtUtil;

    // Signup
    public String signup(SignupRequest request) {

        User user = new User();

        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setPassword(request.getPassword());

        // Save Role (EMPLOYEE / ADMIN)
        user.setRole(request.getRole());

        userRepository.save(user);

        return "User Registered Successfully";
    }

    // Login
    public AuthResponse login(LoginRequest request) {

        Optional<User> user = userRepository.findByEmail(request.getEmail());

        if (user.isPresent() &&
                user.get().getPassword().equals(request.getPassword())) {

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

    // Get User By ID
    public User getUserById(Long id) {

        return userRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("User Not Found"));
    }

    // Update User
    public User updateUser(Long id, User updatedUser) {

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("User Not Found"));

        user.setUsername(updatedUser.getUsername());
        user.setEmail(updatedUser.getEmail());
        user.setPassword(updatedUser.getPassword());
        user.setRole(updatedUser.getRole());

        return userRepository.save(user);
    }

    // Delete User
    public void deleteUser(Long id) {

        User user = userRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("User Not Found"));

        userRepository.delete(user);
    }
}