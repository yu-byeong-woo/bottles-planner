package com.planner.backend.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

@Service
public class GoogleAuthService {

    @Value("${app.dev-email-hash:}")
    private String devEmailHash;

    private final RestTemplate restTemplate = new RestTemplate();

    public record VerifiedUser(String idHash, String name, String email, boolean isDeveloper) {}

    @SuppressWarnings("unchecked")
    public VerifiedUser verifyBearerToken(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            throw new IllegalArgumentException("Missing Bearer token");
        }
        String token = authorizationHeader.substring(7).trim();
        if (token.isEmpty()) {
            throw new IllegalArgumentException("Empty Bearer token");
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(token);
        HttpEntity<Void> entity = new HttpEntity<>(headers);

        ResponseEntity<Map> res = restTemplate.exchange(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                HttpMethod.GET,
                entity,
                Map.class
        );

        Map<String, Object> body = res.getBody();
        if (!res.getStatusCode().is2xxSuccessful() || body == null || body.get("email") == null) {
            throw new SecurityException("Invalid Google token");
        }

        String email = String.valueOf(body.get("email")).trim().toLowerCase();
        String sub = String.valueOf(body.getOrDefault("sub", email));
        String name = String.valueOf(body.getOrDefault("name", "사용자"));

        String emailHash = sha256Hex(email);
        String idHash = sha256Hex(sub);
        boolean isDev = !devEmailHash.isBlank() && devEmailHash.trim().equalsIgnoreCase(emailHash);

        return new VerifiedUser(idHash, name, email, isDev);
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 error", e);
        }
    }
}
