package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.library.application.LibraryCommands.BulkEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.ChannelEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.NewChannel;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.VideoEdit;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.BulkResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.Overview;
import com.wikiaov.community.community.internal.library.application.LibraryViews.RetagResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.SyncReport;
import com.wikiaov.community.community.internal.library.domain.ChannelKind;
import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

@Tag(name = "video-library")
public interface VideoLibraryApi {
    /** The largest page of the Wiki's list. */
    int MAX_PUBLIC_SIZE = 48;

    @Operation(operationId = "videoLibraryApi_videos", summary = "Videos of the library", description = "Public. Published long videos and Shorts of the channels the library reads (ADR-047), newest first. `form` is `VIDEO` or `SHORT`; `heroId` keeps the videos tagged with that hero; with a form of a hero as `heroId`, `holderId` (the hero holding it, ADR-024) also keeps the videos tagged with that hero, which do not say which form; `channel` is a YouTube channel id; `kind` is `OFFICIAL` or `CREATOR` (creators' tips, ADR-057), and without `kind` or `channel` only official channels are listed; `q` searches titles.")
    ResponseEntity<PageSlice<LibraryVideo>> videos(VideoForm form, LibraryCategory category, UUID heroId,
            @Parameter(description = "With `heroId` a form: the hero holding it, whose videos are kept too.") UUID holderId,
            String channel,
            @Parameter(description = "Kind of channel; official only when left out without a channel.") ChannelKind kind,
            @Parameter(description = "Words of the title.") String q, @Min(0) int page,
            @Min(1) @Max(MAX_PUBLIC_SIZE) int size);

    @Operation(operationId = "videoLibraryApi_overview", summary = "Start of the video library", description = "Public. The channels, the 12 newest Shorts and the 8 newest long videos of every category that has some, with totals. Kept two minutes.")
    ResponseEntity<Overview> overview();

    @Operation(operationId = "videoLibraryApi_video", summary = "One video of the library", description = "Public. A published video by its YouTube id; `LIBRARY_VIDEO_NOT_FOUND` when the library does not show it.")
    ResponseEntity<LibraryVideo> video(String youtubeId);

    @Operation(operationId = "videoLibraryApi_adminVideos", summary = "Videos of the library for editors", description = "Admin (`tournament:read`). Every video whatever its status; recordings of live broadcasts only with `form=LIVE`. `untagged=true` keeps those with no hero.")
    PageSlice<AdminVideo> adminVideos(LibraryStatus status, VideoForm form, LibraryCategory category, UUID heroId,
            boolean untagged, String channel, ChannelKind kind, String q, @Min(0) int page,
            @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "videoLibraryApi_update", summary = "Change a video of the library", description = "Admin (`tournament:write`; changing `status` also `tournament:publish`). A field left out stays; a category or heroes set here are kept when titles are read again, `automatic: true` hands both back to the title. `LIBRARY_CONFLICT` when `expectedVersion` is old.")
    AdminVideo update(UUID id, VideoEdit edit);

    @Operation(operationId = "videoLibraryApi_bulk", summary = "Change several videos", description = "Admin (`tournament:publish`). The same `status` or `category` for up to 200 videos.")
    BulkResult bulk(BulkEdit edit);

    @Operation(operationId = "videoLibraryApi_retag", summary = "Read every title again", description = "Admin (`tournament:publish`). Category and heroes of every video an editor did not set, read again from its title, for instance once the Wiki has a new hero.")
    RetagResult retag();

    @Operation(operationId = "videoLibraryApi_channels", summary = "Channels the library reads", description = "Admin (`tournament:read`). Each channel with how far reading it got, its last error and how many of its videos are in each state.")
    List<AdminChannel> channels();

    @Operation(operationId = "videoLibraryApi_addChannel", summary = "Read another channel", description = "Admin (`tournament:publish`). Any link YouTube gives a channel; a handle costs one Data API unit. Its videos come in with the next run. `kind` `CREATOR` reads a creator's channel for its tips on heroes, which wait as drafts (ADR-057); official by default.")
    AdminChannel addChannel(NewChannel input);

    @Operation(operationId = "videoLibraryApi_updateChannel", summary = "Turn a channel on or off", description = "Admin (`tournament:publish`). `enabled` says whether the channel is read; `autoPublish` whether its new videos go on the Wiki at once or wait as drafts; `kind`, when given, whether it is official or a creator's.")
    AdminChannel updateChannel(UUID id, ChannelEdit edit);

    @Operation(operationId = "videoLibraryApi_sync", summary = "Read a channel now", description = "Admin (`tournament:publish`). New uploads and the next pages of the back catalogue, as the background run does. `LIBRARY_UNAVAILABLE` when the Data API is off.")
    SyncReport sync(UUID id);
}
