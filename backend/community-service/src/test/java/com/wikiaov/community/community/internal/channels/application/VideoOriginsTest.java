package com.wikiaov.community.community.internal.channels.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.ChannelOrigin;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.VideoOrigin;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.PlatformErrorCode;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class VideoOriginsTest {
    static final Instant NOW = Instant.parse("2026-12-01T10:00:00Z");
    static final String OFFICIAL = "UCy19QXxbCHh8qVVCbuGk-ig";
    static final String RESTREAM = "UCrestreamrestreamrestre";
    final FakeYouTube youtube = new FakeYouTube();

    VideoOrigins origins(boolean dataApi, int units) {
        youtube.dataApi = dataApi;
        return new VideoOrigins(youtube, new YouTubeBudget(units, Clock.systemUTC()));
    }

    @Test
    void eachVideoNamesTheChannelThatPublishedIt() {
        var answer = origins(true, 10).read(List.of("AAAAAAAAAAA", "BBBBBBBBBBB"), List.of());

        assertThat(answer.videos()).containsExactly(
                new VideoOrigin("AAAAAAAAAAA", "Week 1 Day 1", OFFICIAL, "Garena RoV Thailand"),
                new VideoOrigin("BBBBBBBBBBB", "Watch party", RESTREAM, "Re-stream"));
        assertThat(youtube.calls).containsExactly("videos:AAAAAAAAAAA,BBBBBBBBBBB");
    }

    @Test
    void aVideoYouTubeDoesNotShowIsLeftOutAndNotAskedForAgain() {
        var origins = origins(true, 10);

        origins.read(List.of("AAAAAAAAAAA", "CCCCCCCCCCC"), List.of());
        var again = origins.read(List.of("AAAAAAAAAAA", "CCCCCCCCCCC"), List.of());

        assertThat(again.videos()).extracting(VideoOrigin::id).containsExactly("AAAAAAAAAAA");
        assertThat(youtube.calls).containsExactly("videos:AAAAAAAAAAA,CCCCCCCCCCC");
    }

    @Test
    void aLinkByChannelIdIsAnsweredWithoutYouTube() {
        var link = "https://www.youtube.com/channel/" + OFFICIAL;

        var answer = origins(true, 10).read(List.of(), List.of(link));

        assertThat(answer.channels()).containsExactly(new ChannelOrigin(link, OFFICIAL, null));
        assertThat(youtube.calls).isEmpty();
    }

    @Test
    void aLinkByHandleIsReadOnceAndAnotherSiteIsLeftOut() {
        var origins = origins(true, 10);
        var link = "https://www.youtube.com/@garenarovthai";

        origins.read(List.of(), List.of(link, "https://www.facebook.com/garenarovthai"));
        var answer = origins.read(List.of(), List.of(link));

        assertThat(answer.channels()).containsExactly(new ChannelOrigin(link, OFFICIAL, "Garena RoV Thailand"));
        assertThat(youtube.calls).containsExactly("channel:garenarovthai");
    }

    @Test
    void nothingIsAnsweredWhileTheDataApiIsOff() {
        var failure = catchThrowableOfType(ApiException.class,
                () -> origins(false, 10).read(List.of("AAAAAAAAAAA"), List.of()));

        assertThat(failure.getErrorCode()).isEqualTo(ChannelErrorCode.CHANNEL_UNAVAILABLE);
        assertThat(youtube.calls).isEmpty();
    }

    @Test
    void aSpentQuotaAnswersUnavailable() {
        var failure = catchThrowableOfType(ApiException.class,
                () -> origins(true, 0).read(List.of("AAAAAAAAAAA"), List.of()));

        assertThat(failure.getErrorCode()).isEqualTo(ChannelErrorCode.CHANNEL_UNAVAILABLE);
        assertThat(youtube.calls).isEmpty();
    }

    @Test
    void aMalformedIdIsRefused() {
        var failure = catchThrowableOfType(ApiException.class,
                () -> origins(true, 10).read(List.of("not-an-id"), List.of()));

        assertThat(failure.getErrorCode()).isEqualTo(PlatformErrorCode.INVALID_QUERY_PARAMETER);
    }

    static final class FakeYouTube implements YouTubeSource {
        final List<String> calls = new ArrayList<>();
        boolean dataApi;

        @Override
        public boolean dataApi() {
            return dataApi;
        }

        @Override
        public Optional<ChannelFacts> channel(ChannelAddress address) {
            calls.add("channel:" + address.value());
            return Optional.of(new ChannelFacts(OFFICIAL, "Garena RoV Thailand", "@garenarovthai", null, null, null,
                    null, null));
        }

        @Override
        public Optional<Feed> feed(String channelId) {
            throw new UnsupportedOperationException();
        }

        @Override
        public Optional<UploadPage> uploads(String channelId, @Nullable String pageToken, int size) {
            throw new UnsupportedOperationException();
        }

        @Override
        public Optional<UploadPage> playlist(String playlistId, @Nullable String pageToken, int size) {
            throw new UnsupportedOperationException();
        }

        @Override
        public boolean holds(String playlistId, String videoId) {
            throw new UnsupportedOperationException();
        }

        @Override
        public List<VideoFacts> videos(Collection<String> ids) {
            calls.add("videos:" + String.join(",", ids));
            var found = new ArrayList<VideoFacts>();
            if (ids.contains("AAAAAAAAAAA")) {
                found.add(new VideoFacts("AAAAAAAAAAA", "Week 1 Day 1", NOW, 3600, 10L, null, OFFICIAL,
                        "Garena RoV Thailand"));
            }
            if (ids.contains("BBBBBBBBBBB")) {
                found.add(new VideoFacts("BBBBBBBBBBB", "Watch party", NOW, 3600, 10L, null, RESTREAM, "Re-stream"));
            }
            return found;
        }
    }
}
