package com.wikiaov.community.tournament.internal.planning.application;

import com.wikiaov.community.tournament.CompetitionVideos;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The videos published competitions link to, read from their published copies. */
@Component
class PublishedVideos implements CompetitionVideos {
    private static final Pattern YOUTUBE_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private final CompetitionPlanRepository plans;

    PublishedVideos(CompetitionPlanRepository plans) {
        this.plans = plans;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean namesYouTubeVideo(String videoId) {
        return videoId != null && YOUTUBE_ID.matcher(videoId).matches() && plans.namesVideo(videoId);
    }
}
