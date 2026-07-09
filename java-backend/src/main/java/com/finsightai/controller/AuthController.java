package com.finsightai.controller;

import com.finsightai.model.User;
import com.finsightai.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:3000")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthController(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    // ── POST /api/auth/register ───────────────────────────────

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@RequestBody Map<String, String> payload) {

        String email = payload.get("email");
        String password = payload.get("password");

        // Validate input
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Email and password are required"
            ));
        }

        // Check if user already exists
        if (userRepository.findByEmail(email).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "User with this email already exists"
            ));
        }

        // Create and save new user
        User user = new User(email, passwordEncoder.encode(password));
        userRepository.save(user);

        return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "User registered successfully"
        ));
    }

    // ── POST /api/auth/login ──────────────────────────────────

    @PostMapping("/login")
    public ResponseEntity<Map<String, String>> login(@RequestBody Map<String, String> payload) {

        String email = payload.get("email");
        String password = payload.get("password");

        // Validate input
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", "error",
                    "message", "Email and password are required"
            ));
        }

        // Find user by email
        Optional<User> optionalUser = userRepository.findByEmail(email);

        if (optionalUser.isEmpty()) {
            return ResponseEntity.status(401).body(Map.of(
                    "status", "error",
                    "message", "Invalid email or password"
            ));
        }

        User user = optionalUser.get();

        // Check password
        if (!passwordEncoder.matches(password, user.getPassword())) {
            return ResponseEntity.status(401).body(Map.of(
                    "status", "error",
                    "message", "Invalid email or password"
            ));
        }

        // Build success response
        Map<String, String> response = new HashMap<>();
        response.put("status", "success");
        response.put("message", "Login successful");
        response.put("role", user.getRole());

        return ResponseEntity.ok(response);
    }
}
