package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.collections.application.CollectionCommand;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionChoices;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionView;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.ItemView;
import com.wikiaov.community.community.internal.collections.application.ItemCommand;
import com.wikiaov.community.community.internal.collections.application.MemberCollections;
import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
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
class CollectionController implements CollectionApi {
    private final MemberCollections collections;
    private final HttpServletRequest request;

    CollectionController(MemberCollections collections, HttpServletRequest request) {
        this.collections = collections;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/members/{id}/collections", version = "1")
    public PageSlice<CollectionView> ofMember(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return collections.ofMember(id, page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/members/{id}/collections", version = "1")
    public PageSlice<CollectionView> myOfMember(@PathVariable UUID id, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return collections.ofMember(id, page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/collections/{id}", version = "1")
    public CollectionView one(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return collections.one(id, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/collections/{id}", version = "1")
    public CollectionView myOne(@PathVariable UUID id) {
        QueryParameters.requireOnly(request, Set.of());
        return collections.one(id, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/collections/{id}/items", version = "1")
    public PageSlice<ItemView> items(@PathVariable UUID id, @RequestParam(required = false) @Nullable String kind,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("kind", "page", "size"));
        return collections.items(id, kind(kind), page, size, false);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/collections/{id}/items", version = "1")
    public PageSlice<ItemView> myItems(@PathVariable UUID id, @RequestParam(required = false) @Nullable String kind,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("kind", "page", "size"));
        return collections.items(id, kind(kind), page, size, true);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/collections", version = "1")
    public CollectionChoices choices(@RequestParam(required = false) @Nullable UUID post) {
        QueryParameters.requireOnly(request, Set.of("post"));
        return collections.choices(post);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections", version = "1")
    public CollectionView create(@RequestBody CollectionCommand body) {
        return collections.create(body);
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/me/collections/{id}", version = "1")
    public CollectionView change(@PathVariable UUID id, @RequestBody CollectionCommand body) {
        return collections.change(id, body);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/remove", version = "1")
    public void delete(@PathVariable UUID id) {
        collections.delete(id);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/items", version = "1")
    public ItemView add(@PathVariable UUID id, @RequestBody ItemCommand body) {
        return collections.add(id, body);
    }

    @Override
    @PutMapping(path = ApiPaths.ROOT + "/me/collections/{id}/items/{itemId}", version = "1")
    public ItemView describe(@PathVariable UUID id, @PathVariable UUID itemId, @RequestBody ItemWords body) {
        return collections.describe(id, itemId, body.caption());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/items/{itemId}/move", version = "1")
    public void move(@PathVariable UUID id, @PathVariable UUID itemId, @RequestBody ItemMove body) {
        collections.move(id, itemId, body.before());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/items/{itemId}/remove", version = "1")
    public void takeOut(@PathVariable UUID id, @PathVariable UUID itemId) {
        collections.takeOut(id, itemId);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/posts/{postId}/remove", version = "1")
    public void takeOutPost(@PathVariable UUID id, @PathVariable UUID postId) {
        collections.takeOutPost(id, postId);
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/collections/{id}/reports", version = "1")
    public void report(@PathVariable UUID id, @RequestBody CollectionReport body) {
        collections.report(id, body.reason());
    }

    private static @Nullable ItemKind kind(@Nullable String path) {
        return path == null ? null : ItemKind.ofPath(path).orElseThrow(PageAccess::missing);
    }
}
