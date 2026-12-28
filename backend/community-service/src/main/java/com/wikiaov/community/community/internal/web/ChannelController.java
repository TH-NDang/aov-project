package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Origins;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannelList;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.VideoPage;
import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.application.VideoOrigins;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import com.wikiaov.community.platform.ApiPaths;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ChannelController implements ChannelApi {
    /** Browsers keep an answer a few minutes; the service keeps its own for longer. */
    private static final CacheControl KEPT = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();
    private final PageChannels channels;
    private final VideoOrigins origins;
    private final HttpServletRequest request;

    ChannelController(PageChannels channels, VideoOrigins origins, HttpServletRequest request) {
        this.channels = channels;
        this.origins = origins;
        this.request = request;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/pages/{id}/youtube-channel", version = "1")
    public ResponseEntity<Channel> channel(@PathVariable UUID id, @RequestParam String url) {
        QueryParameters.requireOnly(request, Set.of("url"));
        return ResponseEntity.ok().cacheControl(KEPT).body(channels.channel(id, url));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/pages/youtube-channels", version = "1")
    public ResponseEntity<PageChannelList> channels(@RequestParam List<UUID> ids) {
        QueryParameters.requireOnly(request, Set.of(), Set.of("ids"));
        return ResponseEntity.ok().cacheControl(KEPT).body(new PageChannelList(channels.channels(ids)));
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/pages/{id}/youtube-channel/videos", version = "1")
    public ResponseEntity<VideoPage> videos(@PathVariable UUID id, @RequestParam String url,
            @RequestParam(required = false) UploadForm form, @RequestParam(required = false) String pageToken) {
        QueryParameters.requireOnly(request, Set.of("url", "form", "pageToken"));
        return ResponseEntity.ok().cacheControl(KEPT).body(channels.videos(id, url, form, pageToken));
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/youtube/origins", version = "1")
    public Origins origins(@RequestParam(required = false) List<String> ids,
            @RequestParam(required = false) List<String> channels) {
        QueryParameters.requireOnly(request, Set.of(), Set.of("ids", "channels"));
        return origins.read(ids, channels);
    }
}
