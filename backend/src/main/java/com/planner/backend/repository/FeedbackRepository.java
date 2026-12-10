package com.planner.backend.repository;

import com.planner.backend.entity.FeedbackEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FeedbackRepository extends JpaRepository<FeedbackEntity, String> {
    List<FeedbackEntity> findAllByOrderByCreatedAtDesc();
}
