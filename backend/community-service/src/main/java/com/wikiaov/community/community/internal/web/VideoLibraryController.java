package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.library.application.LibraryCommands.AdminFilter;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.BulkEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.ChannelEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.NewChannel;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.PublicFilter;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.VideoEdit;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.BulkResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.Overview;
import com.wikiaov.community.community.internal.library.application.LibraryViews.RetagResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.SyncReport;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;
import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class VideoLibraryController implements VideoLibraryApi {
    /** Readers' browsers keep an answer briefly; the service keeps the start of the library itself. */
    private static final CacheControl KEPT = CacheControl.maxAge(Duration.ofMinutes(2)).cachePublic();
    private final VideoLibrary library;
    private final HttpServletRequest request;

    VideoLibraryController(VideoLibrary library, HttpServletRequest request) {
        this.library = library;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/videos", version = "1")
    public ResponseEntity<PageSlice<LibraryVideo>> videos(@RequestParam(required = false) VideoForm form,
            @RequestParam(required = false) LibraryCategory category, @RequestParam(required = false) UUID heroId,
            @RequestParam(required = false) UUID holderId, @RequestParam(required = false) String channel,
            @RequestParam(required = false) String q, @RequestParam(required = false) UUID playerId,
            @RequestParam(required = false) UUID seriesId,
            @RequestParam(required = false) String locale,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("form", "category", "heroId", "holderId", "channel", "q",
                "playerId", "seriesId", "locale", "page", "size"));
        var shown = form == VideoForm.LIVE ? null : form;
        var filter = new PublicFilter(shown, category, heroId, holderId, channel, q, playerId, seriesId, locale);
        return ResponseEntity.ok().cacheControl(KEPT).body(library.shown(filter, page, size));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/videos/overview", version = "1")
    public ResponseEntity<Overview> overview() {
        QueryParameters.requireOnly(request, Set.of());
        return ResponseEntity.ok().cacheControl(KEPT).body(library.overview());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/videos/{youtubeId}", version = "1")
    public ResponseEntity<LibraryVideo> video(@PathVariable String youtubeId) {
        QueryParameters.requireOnly(request, Set.of());
        return ResponseEntity.ok().cacheControl(KEPT).body(library.one(youtubeId));
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/videos", version = "1")
    public PageSlice<AdminVideo> adminVideos(@RequestParam(required = false) LibraryStatus status,
            @RequestParam(required = false) VideoForm form, @RequestParam(required = false) LibraryCategory category,
            @RequestParam(required = false) UUID heroId, @RequestParam(defaultValue = "false") boolean untagged,
            @RequestParam(required = false) String channel, @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "30") int size) {
        QueryParameters.requireOnly(request,
                Set.of("status", "form", "category", "heroId", "untagged", "channel", "q", "page", "size"));
        return library.list(new AdminFilter(status, form, category, heroId, untagged, channel, q), page, size);
    }

    @Override
    @PutMapping(path = ApiPaths.ADMIN + "/videos/{id}", version = "1")
    public AdminVideo update(@PathVariable UUID id, @RequestBody VideoEdit edit) {
        return library.update(id, edit);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/videos/bulk", version = "1")
    public BulkResult bulk(@RequestBody BulkEdit edit) {
        return library.bulk(edit);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/videos/retag", version = "1")
    public RetagResult retag() {
        return library.retag();
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/video-channels", version = "1")
    public List<AdminChannel> channels() {
        QueryParameters.requireOnly(request, Set.of());
        return library.channels();
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/video-channels", version = "1")
    public AdminChannel addChannel(@RequestBody NewChannel input) {
        return library.addChannel(input);
    }

    @Override
    @PutMapping(path = ApiPaths.ADMIN + "/video-channels/{id}", version = "1")
    public AdminChannel updateChannel(@PathVariable UUID id, @RequestBody ChannelEdit edit) {
        return library.updateChannel(id, edit);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/video-channels/{id}/sync", version = "1")
    public SyncReport sync(@PathVariable UUID id) {
        return library.sync(id);
    }
}
