package soa.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import soa.dto.AuthResponse;
import soa.dto.LoginRequest;
import soa.dto.SignupRequest;
import soa.entity.User;
import soa.service.AuthService;

@RestController
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    private AuthService authService;

    // Signup
    @PostMapping("/signup")
    public String signup(@RequestBody SignupRequest request) {
        return authService.signup(request);
    }

    // Login
    @PostMapping("/login")
    public AuthResponse login(@RequestBody LoginRequest request) {
        return authService.login(request);
    }

    // Get User by ID
    @GetMapping("/{id}")
    public User getUserById(@PathVariable Long id) {
        return authService.getUserById(id);
    }
    
    @GetMapping("/user/{id}")
    public User getUser(@PathVariable Long id) {
        return authService.getUserById(id);
    }

    // Update User
    @PutMapping("/update/{id}")
    public User updateUser(@PathVariable Long id,  
                           @RequestBody User user) {
        return authService.updateUser(id, user);
    }

    // Delete User
    @DeleteMapping("/delete/{id}")
    public String deleteUser(@PathVariable Long id) {
        authService.deleteUser(id);
        return "User Deleted Successfully";
    }
}