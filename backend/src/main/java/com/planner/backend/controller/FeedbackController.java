package com.planner.backend.controller;

import com.planner.backend.dto.FeedbackDto;
import com.planner.backend.entity.FeedbackEntity;
import com.planner.backend.repository.FeedbackRepository;
import com.planner.backend.security.GoogleAuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class FeedbackController {

    private final FeedbackRepository feedbackRepository;
    private final GoogleAuthService googleAuthService;

    public FeedbackController(FeedbackRepository feedbackRepository, GoogleAuthService googleAuthService) {
        this.feedbackRepository = feedbackRepository;
        this.googleAuthService = googleAuthService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "planner-backend");
    }

    @PostMapping("/feedback")
    public ResponseEntity<FeedbackDto.Response> createFeedback(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @Valid @RequestBody FeedbackDto.CreateRequest req
    ) {
        FeedbackEntity entity = new FeedbackEntity();
        entity.setCategory(req.category().trim());
        entity.setMessage(req.message().trim());

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            try {
                var user = googleAuthService.verifyBearerToken(authHeader);
                entity.setAuthorLabel(user.name());
                entity.setAuthorHash(user.idHash());
            } catch (Exception ignored) {
                entity.setAuthorLabel(req.authorLabel() != null && !req.authorLabel().isBlank() ? req.authorLabel().trim() : "익명 사용자");
            }
        } else {
            entity.setAuthorLabel(req.authorLabel() != null && !req.authorLabel().isBlank() ? req.authorLabel().trim() : "익명 사용자");
        }

        FeedbackEntity saved = feedbackRepository.save(entity);
        return ResponseEntity.status(HttpStatus.CREATED).body(FeedbackDto.Response.from(saved));
    }

    @GetMapping("/admin/feedback")
    public List<FeedbackDto.Response> listAllForDeveloper(
            @RequestHeader("Authorization") String authHeader
    ) {
        requireDeveloper(authHeader);
        return feedbackRepository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(FeedbackDto.Response::from)
                .toList();
    }

    @PatchMapping("/admin/feedback/{id}")
    public FeedbackDto.Response updateStatus(
            @RequestHeader("Authorization") String authHeader,
            @PathVariable String id,
            @Valid @RequestBody FeedbackDto.StatusUpdateRequest req
    ) {
        requireDeveloper(authHeader);
        FeedbackEntity entity = feedbackRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "피드백을 찾을 수 없습니다."));
        entity.setStatus(req.status().trim());
        return FeedbackDto.Response.from(feedbackRepository.save(entity));
    }

    private void requireDeveloper(String authHeader) {
        try {
            var user = googleAuthService.verifyBearerToken(authHeader);
            if (!user.isDeveloper()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "개발자 권한이 필요합니다.");
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "유효한 Google 인증 토큰이 필요합니다.");
        }
    }
}
