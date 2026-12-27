package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.PostViews;
import com.wikiaov.community.community.internal.history.application.HistoryViews.SeenItem;
import com.wikiaov.community.community.internal.history.application.HistoryViews.WatchedVideos;
import com.wikiaov.community.community.internal.history.application.ViewingHistory;
import com.wikiaov.community.community.internal.history.domain.HistoryKind;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.social.application.PostReadings;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HistoryController implements HistoryApi {
    private final PostReadings readings;
    private final ViewingHistory history;
    private final HttpServletRequest request;

    HistoryController(PostReadings readings, ViewingHistory history, HttpServletRequest request) {
        this.readings = readings;
        this.history = history;
        this.request = request;
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/posts/{id}/views", version = "1")
    public PostViews viewPost(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return readings.byGuest(id, request.getRemoteAddr());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/posts/{id}/views", version = "1")
    public PostViews readPost(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return history.read(id);
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/me/history/videos/{id}", version = "1")
    public void watchVideo(@PathVariable String id, @RequestBody VideoPlace body) {
        QueryParameters.requireOnly(request, Set.of());
        history.watch(id, body.second(), body.live(), body.done());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/history", version = "1")
    public PageSlice<SeenItem> list(@RequestParam(required = false) @Nullable String kind,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("kind", "page", "size"));
        return history.list(kind == null ? null : kind(kind), page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/history/videos", version = "1")
    public WatchedVideos places() {
        QueryParameters.requireOnly(request, Set.of());
        return history.places();
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/history/{kind}/{id}/remove", version = "1")
    public void forget(@PathVariable String kind, @PathVariable String id) {
        QueryParameters.requireOnly(request, Set.of());
        history.forget(kind(kind), id);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/history/clear", version = "1")
    public void forgetAll() {
        QueryParameters.requireOnly(request, Set.of());
        history.forgetAll();
    }

    private static HistoryKind kind(String path) {
        return HistoryKind.ofPath(path).orElseThrow(PageAccess::missing);
    }
}
