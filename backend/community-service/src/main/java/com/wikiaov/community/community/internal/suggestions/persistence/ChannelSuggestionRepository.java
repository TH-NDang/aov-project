package com.wikiaov.community.community.internal.suggestions.persistence;

import com.wikiaov.community.community.internal.domain.ClaimStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChannelSuggestionRepository extends JpaRepository<ChannelSuggestion, UUID> {

    Page<ChannelSuggestion> findByStatusOrderByCreatedAtAsc(ClaimStatus status, Pageable pageable);

    List<ChannelSuggestion> findByActorOrderByCreatedAtDesc(String actor);

    long countByActorAndStatus(String actor, ClaimStatus status);

    /** Who waits to hear about this channel for a page. */
    List<ChannelSuggestion> findByStatusAndChannelKeyAndPageId(ClaimStatus status, String channelKey, UUID pageId);

    /** Who waits to hear about this channel for a person without a page. */
    List<ChannelSuggestion> findByStatusAndChannelKeyAndPageIdIsNull(ClaimStatus status, String channelKey);
}
