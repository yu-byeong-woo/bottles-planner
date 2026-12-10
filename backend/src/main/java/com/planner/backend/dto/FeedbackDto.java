package com.planner.backend.dto;

import com.planner.backend.entity.FeedbackEntity;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class FeedbackDto {

    public record CreateRequest(
            @NotBlank @Size(max = 30) String category,
            @NotBlank @Size(max = 2000) String message,
            @Size(max = 80) String authorLabel
    ) {}

    public record StatusUpdateRequest(
            @NotBlank @Size(max = 20) String status
    ) {}

    public record Response(
            String id,
            String category,
            String message,
            String status,
            String authorLabel,
            long createdAt
    ) {
        public static Response from(FeedbackEntity e) {
            return new Response(
                    e.getId(),
                    e.getCategory(),
                    e.getMessage(),
                    e.getStatus(),
                    e.getAuthorLabel(),
                    e.getCreatedAt()
            );
        }
    }
}
