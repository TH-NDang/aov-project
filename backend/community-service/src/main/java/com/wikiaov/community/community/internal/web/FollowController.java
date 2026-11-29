package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FollowState;
import com.wikiaov.community.community.internal.application.PageViews.FollowedEntity;
import com.wikiaov.community.community.internal.domain.FollowKind;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.social.application.EntityFollows;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class FollowController implements FollowApi {
    private final EntityFollows follows;
    private final HttpServletRequest request;

    FollowController(EntityFollows follows, HttpServletRequest request) {
        this.follows = follows;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/follows/{kind}/{id}", version = "1")
    public FollowState state(@PathVariable String kind, @PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return follows.state(kind(kind), id, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/follows/{kind}/{id}", version = "1")
    public FollowState myState(@PathVariable String kind, @PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return follows.state(kind(kind), id, true);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/follows/{kind}/{id}", version = "1")
    public FollowState follow(@PathVariable String kind, @PathVariable UUID id, @RequestBody FollowTarget body) {
        QueryParameters.requireOnly(request, Set.of());
        return follows.follow(kind(kind), id, body.following());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/follows/entities", version = "1")
    public PageSlice<FollowedEntity> mine(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.mine(page, size);
    }

    private static FollowKind kind(String path) {
        return FollowKind.ofPath(path).orElseThrow(PageAccess::missing);
    }
}
