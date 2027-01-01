package com.wikiaov.community.community.internal.channels.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.tournament.BroadcastChannels.State;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class BroadcastChannelReaderTest {
    static final String CHANNEL = "UCpnQwjzvDm1MOMtZV2zkVpA";
    static final Instant NOW = Instant.parse("2026-12-04T10:00:00Z");
    static final Instant SINCE = Instant.parse("2026-12-02T00:00:00Z");
    final FakeYouTube youtube = new FakeYouTube();
    final MovingClock clock = new MovingClock();

    BroadcastChannelReader reader(int units) {
        return new BroadcastChannelReader(youtube, new YouTubeBudget(units, clock), mock(PageRepository.class), clock);
    }

    @Test
    void theFirstCallReadsTheUploadsListBackToTheStartAndLaterCallsOnlyTheFeed() {
        youtube.pages.put(null, page(List.of(upload("feedvideo01", "AIC 2026 day", 1)), "p2"));
        youtube.pages.put("p2", page(List.of(upload("older000001", "AIC 2026 first day", 40),
                upload("before00001", "Other", 80)), "p3"));
        var reader = reader(1100);

        var first = reader.uploads(CHANNEL, SINCE, title -> title.contains("AIC"));
        var calls = List.copyOf(youtube.calls);
        youtube.calls.clear();
        var second = reader.uploads(CHANNEL, SINCE, title -> title.contains("AIC"));

        assertThat(first.complete()).isTrue();
        assertThat(first.videos()).extracting(video -> video.videoId()).containsExactly("feedvideo01", "older000001");
        assertThat(calls).containsExactly("feed", "playlist:UUpnQwjzvDm1MOMtZV2zkVpA:null",
                "playlist:UUpnQwjzvDm1MOMtZV2zkVpA:p2",
                "videos:2");
        assertThat(youtube.calls).containsExactly("feed");
        assertThat(second.videos()).hasSize(2);
    }

    @Test
    void aStreamThatIsOnIsReadAgainAfterAFewMinutes() {
        youtube.pages.put(null, page(List.of(), null));
        youtube.live.put("feedvideo01", Broadcast.LIVE);
        var reader = reader(1100);
        reader.uploads(CHANNEL, SINCE, title -> true);
        youtube.calls.clear();

        clock.now = NOW.plus(Duration.ofMinutes(2));
        reader.uploads(CHANNEL, SINCE, title -> true);
        var soon = List.copyOf(youtube.calls);
        youtube.calls.clear();
        youtube.live.remove("feedvideo01");
        clock.now = NOW.plus(Duration.ofMinutes(6));
        var later = reader.uploads(CHANNEL, SINCE, title -> true);

        assertThat(soon).containsExactly("feed");
        assertThat(youtube.calls).containsExactly("feed", "videos:1");
        assertThat(later.videos().getFirst().state()).isEqualTo(State.DONE);
    }

    @Test
    void aSpentShareLeavesTheListIncompleteAndSaysWhy() {
        youtube.pages.put(null, page(List.of(), "p2"));
        youtube.pages.put("p2", page(List.of(), null));
        var reader = reader(1000);

        var uploads = reader.uploads(CHANNEL, SINCE, title -> true);

        assertThat(uploads.complete()).isFalse();
        assertThat(uploads.error()).contains("spent");
        assertThat(youtube.calls).containsExactly("feed");
    }

    @Test
    void nothingIsReadWithoutTheDataApi() {
        youtube.dataApi = false;

        var uploads = reader(1100).uploads(CHANNEL, SINCE, title -> true);

        assertThat(uploads.videos()).isEmpty();
        assertThat(uploads.complete()).isFalse();
        assertThat(youtube.calls).isEmpty();
    }

    static YouTubeSource.Upload upload(String id, String title, int hoursAgo) {
        return new YouTubeSource.Upload(id, title, NOW.minus(Duration.ofHours(hoursAgo)), null, false);
    }

    static YouTubeSource.UploadPage page(List<YouTubeSource.Upload> uploads, @Nullable String next) {
        return new YouTubeSource.UploadPage(uploads, next);
    }

    static final class MovingClock extends Clock {
        Instant now = NOW;

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    static final class FakeYouTube implements YouTubeSource {
        final List<String> calls = new ArrayList<>();
        final Map<String, UploadPage> pages = new HashMap<>();
        final Map<String, Broadcast> live = new HashMap<>();
        final Map<String, Upload> known = new HashMap<>();
        boolean dataApi = true;

        @Override
        public boolean dataApi() {
            return dataApi;
        }

        @Override
        public Optional<ChannelFacts> channel(ChannelAddress address) {
            calls.add("channel");
            return Optional.empty();
        }

        @Override
        public Optional<Feed> feed(String channelId) {
            calls.add("feed");
            var upload = upload("feedvideo01", "AIC 2026 day", 1);
            known.put(upload.id(), upload);
            return Optional.of(new Feed("Liên Quân Mobile eSports-Garena", List.of(upload)));
        }

        @Override
        public Optional<UploadPage> uploads(String channelId, @Nullable String pageToken, int size) {
            throw new UnsupportedOperationException();
        }

        @Override
        public Optional<UploadPage> playlist(String playlistId, @Nullable String pageToken, int size) {
            calls.add("playlist:" + playlistId + ":" + pageToken);
            var found = pages.get(pageToken);
            if (found != null) {
                found.uploads().forEach(upload -> known.put(upload.id(), upload));
            }
            return Optional.ofNullable(found);
        }

        @Override
        public boolean holds(String playlistId, String videoId) {
            throw new UnsupportedOperationException();
        }

        @Override
        public List<VideoFacts> videos(Collection<String> ids) {
            calls.add("videos:" + ids.size());
            return ids.stream().map(id -> {
                var upload = known.get(id);
                var state = live.get(id);
                return new VideoFacts(id, upload.title(), upload.publishedAt(), null, null, state, CHANNEL,
                        "Liên Quân Mobile eSports-Garena", true, "⚡ 13:00 ▶ A vs B", upload.publishedAt());
            }).toList();
        }
    }
}
