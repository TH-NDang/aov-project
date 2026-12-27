package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.DeskPost;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.PostCounts;
import com.wikiaov.community.community.internal.application.PageViews.PostFigures;
import com.wikiaov.community.community.internal.application.PageViews.TopWriter;
import com.wikiaov.community.community.internal.domain.PostMeasure;
import com.wikiaov.community.community.internal.social.application.StaffPostFigures;
import com.wikiaov.community.community.internal.social.application.StaffPosts;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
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
class StaffPostController implements StaffPostApi {
    private final StaffPosts posts;
    private final StaffPostFigures figures;
    private final HttpServletRequest request;

    StaffPostController(StaffPosts posts, StaffPostFigures figures, HttpServletRequest request) {
        this.posts = posts;
        this.figures = figures;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/admin/posts", version = "1")
    public PageSlice<DeskPost> list(@RequestParam(required = false) String state,
            @RequestParam(required = false) String q, @RequestParam(required = false) PostMeasure by,
            @RequestParam(defaultValue = "7") int days, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        QueryParameters.requireOnly(request, Set.of("state", "q", "by", "days", "page", "size"));
        return posts.list(state, q, by, days, page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/admin/posts/counts", version = "1")
    public PostCounts counts(@RequestParam(required = false) String q) {
        QueryParameters.requireOnly(request, Set.of("q"));
        return posts.counts(q);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/admin/posts/figures", version = "1")
    public PostFigures figures(@RequestParam(defaultValue = "7") int days) {
        QueryParameters.requireOnly(request, Set.of("days"));
        return figures.of(days);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/admin/posts/{id}/figures", version = "1")
    public PostFigures postFigures(@PathVariable UUID id, @RequestParam(defaultValue = "7") int days) {
        QueryParameters.requireOnly(request, Set.of("days"));
        return figures.of(id, days);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/admin/posts/writers", version = "1")
    public List<TopWriter> writers(@RequestParam(defaultValue = "VIEWS") PostMeasure by,
            @RequestParam(defaultValue = "7") int days) {
        QueryParameters.requireOnly(request, Set.of("by", "days"));
        return figures.writers(by, days);
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/admin/posts/{id}/subjects", version = "1")
    public FeedPost subjects(@PathVariable UUID id, @RequestBody SubjectsWrite body) {
        QueryParameters.requireOnly(request, Set.of());
        return posts.subjects(id, body.subjects(), !Boolean.FALSE.equals(body.settled()));
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/admin/posts/{id}/visibility", version = "1")
    public FeedPost visibility(@PathVariable UUID id, @RequestBody Visibility body) {
        QueryParameters.requireOnly(request, Set.of());
        return posts.visibility(id, body.hidden());
    }
}
