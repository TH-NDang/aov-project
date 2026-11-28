package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.community.internal.social.application.CommunityMembers;
import com.wikiaov.community.community.internal.social.application.PageCommunity;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MemberController implements MemberApi {
    private final CommunityMembers members;
    private final PageCommunity social;
    private final HttpServletRequest request;

    MemberController(CommunityMembers members, PageCommunity social, HttpServletRequest request) {
        this.members = members;
        this.social = social;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}", version = "1")
    public PublicMember member(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return members.profile(id);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/posts", version = "1")
    public PageSlice<FeedPost> posts(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return social.memberPosts(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/posts", version = "1")
    public PageSlice<FeedPost> myPosts(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return social.memberPosts(id, page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/member", version = "1")
    public MemberSettings own() {
        QueryParameters.requireOnly(request, Set.of());
        return members.own();
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/me/member", version = "1")
    public MemberSettings change(@RequestBody MemberChange body) {
        return members.change(body.hidden(), body.region());
    }
}
