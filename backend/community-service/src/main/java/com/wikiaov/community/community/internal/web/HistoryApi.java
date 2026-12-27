package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.PostViews;
import com.wikiaov.community.community.internal.history.application.HistoryViews.SeenItem;
import com.wikiaov.community.community.internal.history.application.HistoryViews.WatchedVideos;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Tag(name = "history")
public interface HistoryApi {
    /** Longer than any broadcast. */
    int MAX_SECOND = 604_800;

    /**
     * How far a video was watched: {@code second} of its play, whether it was still on ({@code live}), and whether it
     * was seen to its end.
     */
    record VideoPlace(
            @Min(0) @Max(MAX_SECOND) int second,
            boolean live,
            boolean done
    ) {
    }

    @Operation(operationId = "historyApi_viewPost", summary = "Count a guest's reading of a post", description = "Public (ADR-093). The page calls it once the post was opened or stood on screen for five seconds, and the browser remembers it for a day. One address adds at most 20 views to a post within a day; past that the answer is the count as it stands. A post that is not on show answers `PAGE_NOT_FOUND`.")
    PostViews viewPost(UUID id);

    @Operation(operationId = "historyApi_readPost", summary = "Count the reader's reading of a post and keep it in their history", description = "As the public one, for an account: it counts once a day per post, wherever the account reads it. The writer's own reading neither counts nor is kept.")
    PostViews readPost(UUID id);

    @Operation(operationId = "historyApi_watchVideo", summary = "Keep how far the reader watched a video", description = "`id` is a YouTube id of the feed; one the feed does not know answers `LIBRARY_VIDEO_NOT_FOUND`. A video once `done` stays so.")
    void watchVideo(String id, @Valid VideoPlace body);

    @Operation(operationId = "historyApi_list", summary = "What the reader read and watched", description = "The latest first, at most the last 1,000. `kind` is `posts` or `videos`; without it both. Each item has either `post`, as the feed shows it, or `video`. A post hidden since is left out of its page, so a page can hold fewer than `size`.")
    PageSlice<SeenItem> list(@Nullable String kind, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "historyApi_places", summary = "How far the reader watched each video", description = "The last 300 videos, so that every browser of the account goes on from where it stopped.")
    WatchedVideos places();

    @Operation(operationId = "historyApi_forget", summary = "Take one post or video out of the reader's history", description = "`kind` is `posts` or `videos`. The post keeps its count of views. Repeats change nothing.")
    void forget(String kind, String id);

    @Operation(operationId = "historyApi_forgetAll", summary = "Empty the reader's history")
    void forgetAll();
}
