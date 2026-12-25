package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.Following;
import com.wikiaov.community.community.internal.application.PageViews.MemberCard;
import com.wikiaov.community.community.internal.application.PageViews.MemberComment;
import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.Post;
import com.wikiaov.community.community.internal.application.PageViews.Profile;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.community.internal.domain.PostContent;
import com.wikiaov.community.community.internal.social.application.CommunityMembers;
import com.wikiaov.community.community.internal.social.application.MemberFollows;
import com.wikiaov.community.community.internal.social.application.MemberPosts;
import com.wikiaov.community.community.internal.social.application.PostComments;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MemberController implements MemberApi {
    private final CommunityMembers members;
    private final MemberPosts posts;
    private final PostComments comments;
    private final MemberFollows follows;
    private final HttpServletRequest request;

    MemberController(CommunityMembers members, MemberPosts posts, PostComments comments, MemberFollows follows,
            HttpServletRequest request) {
        this.members = members;
        this.posts = posts;
        this.comments = comments;
        this.follows = follows;
        this.request = request;
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/posts", version = "1")
    public Post writePost(@RequestBody OwnPost body) {
        return posts.write(null, null, content(body), body.subjects(), body.publish());
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/me/posts/{id}", version = "1")
    public Post updatePost(@PathVariable UUID id, @RequestBody OwnPost body) {
        return posts.write(id, body.version(), content(body), body.subjects(), body.publish());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/posts/{id}/reports", version = "1")
    public void reportPost(@PathVariable UUID id, @RequestBody OwnPostReport body) {
        posts.report(id, body.commentId(), body.reason());
    }

    private static PostContent content(OwnPost body) {
        return new PostContent(body.kind(), body.title(), body.body(), body.videoUrl(), body.imageUrls());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}", version = "1")
    public PublicMember member(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return members.profile(id, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/posts", version = "1")
    public PageSlice<FeedPost> posts(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return posts.list(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/posts", version = "1")
    public PageSlice<FeedPost> myPosts(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return posts.list(id, page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}", version = "1")
    public PublicMember myMember(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return members.profile(id, true);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/members/{id}/follow", version = "1")
    public Following follow(@PathVariable UUID id, @RequestBody FollowMember body) {
        return follows.follow(id, body.following());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/followers", version = "1")
    public PageSlice<MemberCard> followers(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.followers(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/followers", version = "1")
    public PageSlice<MemberCard> myFollowers(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.followers(id, page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/following/members", version = "1")
    public PageSlice<MemberCard> followingMembers(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.followingMembers(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/following/members", version = "1")
    public PageSlice<MemberCard> myFollowingMembers(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.followingMembers(id, page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/following/pages", version = "1")
    public PageSlice<Profile> followingPages(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return follows.followingPages(id, page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/comments", version = "1")
    public PageSlice<MemberComment> comments(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return comments.writtenBy(id, page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/likes", version = "1")
    public PageSlice<FeedPost> reacted(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return posts.reacted(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/likes", version = "1")
    public PageSlice<FeedPost> myReacted(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return posts.reacted(id, page, size, true);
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
