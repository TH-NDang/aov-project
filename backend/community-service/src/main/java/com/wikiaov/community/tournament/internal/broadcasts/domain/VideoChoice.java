package com.wikiaov.community.tournament.internal.broadcasts.domain;

import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Kind;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Placement;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import com.wikiaov.community.tournament.internal.domain.VideoLinks;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * The videos a match keeps once broadcasts are read (ADR-049, spec 04 main and other videos). A match without a video
 * of its own (none, or only the page of a wiki) takes the main video the broadcasts give. The stream of the day that a
 * match already uses gives way to the video of the match once the channel posts it, and stays among the other videos.
 * Any other video, chosen by an editor, stays the main one. Other official channels are added after the videos already
 * listed, up to the limit.
 */
public final class VideoChoice {
    private static final Pattern YOUTUBE_ID = Pattern.compile(
            "^https?://(?:www\\.|m\\.)?(?:youtube\\.com/(?:watch\\?(?:.*&)?v=|live/|embed/|shorts/)|youtu\\.be/)([\\w-]{11})");

    private VideoChoice() {
    }

    public enum Change {
        /** The match had no video and now has one. */
        ADDED,
        /** The stream of the day gave way to the video of the match. */
        UPGRADED,
        /** The stream the match already used now opens at the second the match was due. */
        TIMED,
        /** Only other videos were added. */
        OTHERS
    }

    /** What the match holds after the change. */
    public record Update(
            Change change,
            String sourceUrl,
            List<VideoLink> otherVideos
    ) {
        public Update {
            otherVideos = List.copyOf(otherVideos);
        }
    }

    public static Optional<Update> decide(@Nullable String sourceUrl, List<VideoLink> otherVideos,
            Placement placement) {
        var main = placement.main();
        if (main == null) {
            return Optional.empty();
        }
        var current = youtubeId(sourceUrl);
        var others = new ArrayList<>(otherVideos);

        Change change;
        String url;
        if (current.isEmpty()) {
            change = Change.ADDED;
            url = main.url();
            if (sourceUrl != null && !sourceUrl.isBlank() && !wikiPage(sourceUrl)) {
                others.addFirst(new VideoLink(sourceUrl.strip(), null));
            }
        } else if (main.kind() == Kind.MATCH && !current.get().equals(main.videoId())
                && placement.dayStreams().contains(current.get())) {
            change = Change.UPGRADED;
            url = main.url();
            others.addFirst(new VideoLink(sourceUrl.strip(), main.label()));
        } else if (current.get().equals(main.videoId()) && !sourceUrl.contains("t=") && main.url().contains("&t=")) {
            change = Change.TIMED;
            url = main.url();
        } else {
            change = Change.OTHERS;
            url = sourceUrl.strip();
        }

        var seen = new HashSet<String>();
        seen.add(youtubeId(url).orElse(url));
        var kept = new ArrayList<VideoLink>();
        for (var link : others) {
            if (seen.add(youtubeId(link.url()).orElse(link.url()))) {
                kept.add(link);
            }
        }
        for (var other : placement.others()) {
            if (kept.size() < VideoLinks.MAX_LINKS && seen.add(other.videoId())) {
                kept.add(new VideoLink(other.url(), other.label()));
            }
        }
        if (kept.size() > VideoLinks.MAX_LINKS) {
            kept.subList(VideoLinks.MAX_LINKS, kept.size()).clear();
        }

        if (change == Change.OTHERS && kept.equals(otherVideos)) {
            return Optional.empty();
        }
        return Optional.of(new Update(change, url, kept));
    }

    /** The id of the YouTube video a link plays; empty for any other link. */
    public static Optional<String> youtubeId(@Nullable String url) {
        if (url == null) {
            return Optional.empty();
        }
        var found = YOUTUBE_ID.matcher(url.strip());
        return found.find() ? Optional.of(found.group(1)) : Optional.empty();
    }

    /** A page of a wiki about the tournament, which the result keeps as its source: not a video. */
    private static boolean wikiPage(String url) {
        return url.contains("liquipedia.net/");
    }
}
