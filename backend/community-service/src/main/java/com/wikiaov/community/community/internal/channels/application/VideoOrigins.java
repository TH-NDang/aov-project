package com.wikiaov.community.community.internal.channels.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.ChannelOrigin;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Origins;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.VideoOrigin;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.ApiFieldError;
import com.wikiaov.community.platform.PlatformErrorCode;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Which channel published a match video, and which channels a tournament's links name (spec 04, main and other videos
 * of a match). Editors read it to keep the organizer's own broadcast as the video every time mark refers to. Only the
 * Data API knows who published a video, so nothing is answered while it is off; answers are kept a day, a video that
 * was not found an hour.
 */
@Service
public class VideoOrigins {
    /** Videos of one request: one Data API call reads them all. */
    public static final int MAX_VIDEOS = 50;
    /** Channel links of one request; a link by handle costs a unit the first time it is read. */
    public static final int MAX_CHANNELS = 10;
    static final Duration KEPT = Duration.ofDays(1);
    static final Duration MISSING_KEPT = Duration.ofHours(1);
    private static final Pattern VIDEO_ID = Pattern.compile("[\\w-]{11}");
    private static final Logger LOG = LoggerFactory.getLogger(VideoOrigins.class);
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final Cache<String, VideoOrigin> videos;
    private final Cache<String, Boolean> missing;
    private final Cache<String, Optional<ChannelFacts>> channels;

    VideoOrigins(YouTubeSource source, YouTubeBudget budget) {
        this.source = source;
        this.budget = budget;
        this.videos = Caffeine.newBuilder().expireAfterWrite(KEPT).maximumSize(20_000).build();
        this.missing = Caffeine.newBuilder().expireAfterWrite(MISSING_KEPT).maximumSize(5_000).build();
        this.channels = Caffeine.newBuilder().expireAfterWrite(KEPT).maximumSize(2_000).build();
    }

    public Origins read(List<String> videoIds, List<String> channelUrls) {
        var ids = new LinkedHashSet<>(videoIds == null ? List.<String>of() : videoIds);
        var urls = new LinkedHashSet<>(channelUrls == null ? List.<String>of() : channelUrls);
        if (ids.size() > MAX_VIDEOS || ids.stream().anyMatch(id -> id == null || !VIDEO_ID.matcher(id).matches())) {
            throw invalid("videoIds", "Give at most " + MAX_VIDEOS + " YouTube video ids of 11 characters.");
        }
        if (urls.size() > MAX_CHANNELS || urls.stream().anyMatch(url -> url == null || url.length() > 2048)) {
            throw invalid("channels", "Give at most " + MAX_CHANNELS + " channel links.");
        }
        if (!source.dataApi()) {
            throw unavailable("Who published a video needs the YouTube Data API, which is off.");
        }

        return new Origins(videos(List.copyOf(ids)), channels(List.copyOf(urls)));
    }

    private List<VideoOrigin> videos(List<String> ids) {
        var unknown = ids.stream()
                .filter(id -> videos.getIfPresent(id) == null && missing.getIfPresent(id) == null)
                .toList();
        if (!unknown.isEmpty()) {
            spend();
            List<YouTubeSource.VideoFacts> found;
            try {
                found = source.videos(unknown);
            } catch (Unavailable failure) {
                throw failed(failure);
            }
            for (var facts : found) {
                if (facts.channelId() != null) {
                    videos.put(facts.id(), new VideoOrigin(facts.id(), facts.title(), facts.channelId(),
                            facts.channelTitle()));
                }
            }
            unknown.stream().filter(id -> videos.getIfPresent(id) == null).forEach(id -> missing.put(id, true));
        }
        return ids.stream().map(videos::getIfPresent).filter(origin -> origin != null).toList();
    }

    private List<ChannelOrigin> channels(List<String> urls) {
        var origins = new ArrayList<ChannelOrigin>();
        for (var url : urls) {
            var address = ChannelAddress.of(url).orElse(null);
            if (address == null) {
                continue;
            }
            var kept = channels.getIfPresent(address.key());
            if (kept == null && address.kind() == ChannelAddress.Kind.ID) {
                // A link by id names its channel without asking YouTube.
                origins.add(new ChannelOrigin(url, address.value(), null));
                continue;
            }
            if (kept == null) {
                spend();
                try {
                    kept = source.channel(address);
                } catch (Unavailable failure) {
                    throw failed(failure);
                }
                channels.put(address.key(), kept);
            }
            kept.ifPresent(facts -> origins.add(new ChannelOrigin(url, facts.id(), facts.title())));
        }
        return origins;
    }

    private void spend() {
        if (!budget.spend()) {
            throw unavailable("Today's share of the YouTube Data API quota is spent.");
        }
    }

    private ApiException failed(Unavailable failure) {
        if (failure.quota()) {
            budget.exhaust();
        }
        LOG.warn("YouTube could not be read: {}", failure.getMessage());
        return unavailable("YouTube cannot be read now.");
    }

    private static ApiException unavailable(String detail) {
        return new ApiException(ChannelErrorCode.CHANNEL_UNAVAILABLE, detail);
    }

    private static ApiException invalid(String parameter, String detail) {
        return new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER, detail,
                List.of(new ApiFieldError(parameter, "INVALID_VALUE", "Invalid value.")));
    }
}
