package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.feed.application.CommunityFeed;
import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePages;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveNow;
import com.wikiaov.community.community.internal.feed.application.FeedViews.OfficialChannels;
import com.wikiaov.community.community.internal.feed.application.WatchPage;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Set;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FeedController implements FeedApi {
    /** The same answers for every reader, so browsers keep them briefly. */
    private static final CacheControl KEPT = CacheControl.maxAge(Duration.ofMinutes(1)).cachePublic();
    private final CommunityFeed feed;
    private final WatchPage watch;
    private final HttpServletRequest request;

    FeedController(CommunityFeed feed, WatchPage watch, HttpServletRequest request) {
        this.feed = feed;
        this.watch = watch;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/videos", version = "1")
    public ResponseEntity<PageSlice<FeedVideo>> videos(@RequestParam(required = false) VideoForm form,
            @RequestParam(required = false) String about, @RequestParam(required = false) Boolean official,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("form", "about", "official", "page", "size"));
        return kept(feed.videos(form == VideoForm.LIVE ? null : form, about, official, page, size));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/picks", version = "1")
    public ResponseEntity<FeedVideos> picks(@RequestParam(required = false) PageContent.Kind kind,
            @RequestParam(required = false) String region, @RequestParam(defaultValue = "12") int size) {
        QueryParameters.requireOnly(request, Set.of("kind", "region", "size"));
        var picks = feed.picks(kind, region, size);
        return picks.items().isEmpty() ? unread(picks) : kept(picks);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/videos/{youtubeId}", version = "1")
    public ResponseEntity<FeedVideo> video(@PathVariable String youtubeId) {
        QueryParameters.requireOnly(request, Set.of());
        return kept(watch.one(youtubeId));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/videos/{youtubeId}/next", version = "1")
    public ResponseEntity<FeedVideos> next(@PathVariable String youtubeId,
            @RequestParam(defaultValue = "12") int size) {
        QueryParameters.requireOnly(request, Set.of("size"));
        return kept(watch.next(youtubeId, size));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/live", version = "1")
    public ResponseEntity<LiveNow> live() {
        QueryParameters.requireOnly(request, Set.of());
        var live = feed.live();
        return live.checkedAt() == null ? unread(live) : kept(live);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/official/videos", version = "1")
    public ResponseEntity<PageSlice<FeedVideo>> officialVideos(@RequestParam(required = false) VideoForm form,
            @RequestParam(required = false) String region, @RequestParam(required = false) String channel,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("form", "region", "channel", "page", "size"));
        var videos = feed.officialVideos(form == VideoForm.LIVE ? null : form, region, channel, page, size);
        return videos.totalElements() == 0 ? unread(videos) : kept(videos);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/official/channels", version = "1")
    public ResponseEntity<OfficialChannels> officialChannels() {
        QueryParameters.requireOnly(request, Set.of());
        var channels = feed.officialChannels();
        return channels.items().stream().allMatch(row -> row.latestAt() == null) ? unread(channels) : kept(channels);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/feed/pages", version = "1")
    public ResponseEntity<ActivePages> pages() {
        QueryParameters.requireOnly(request, Set.of());
        return kept(feed.pages());
    }

    /** What stands in until the first reading after a start is done: a reader asks again in a moment. */
    private static <T> ResponseEntity<T> unread(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }

    private static <T> ResponseEntity<T> kept(T body) {
        return ResponseEntity.ok().cacheControl(KEPT).body(body);
    }
}
