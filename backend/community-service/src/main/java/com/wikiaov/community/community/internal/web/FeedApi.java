package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePages;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveNow;
import com.wikiaov.community.community.internal.feed.application.FeedViews.OfficialChannels;
import com.wikiaov.community.community.internal.feed.application.FeedViews.Topics;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;

@Tag(name = "feed")
public interface FeedApi {
    int MAX_VIDEOS = 48;
    /** Deep enough for everything the feed keeps. */
    int MAX_PAGE = 1_000;
    int MAX_NEXT = 30;

    @Operation(operationId = "feedApi_videos", summary = "Videos of the feed", description = "Public. Videos of the official channels (ADR-047) and of the creators' channels (ADR-034), newest first; two long videos of one channel stand at least a day apart. `form` is `VIDEO` or `SHORT`. `about` (`hero:id`) keeps every video whose title names the hero; a subject of another kind has no videos. `official` keeps one side: `true` the official channels, `false` the creators. After a start of the service the creators' videos join within a minute.")
    ResponseEntity<PageSlice<FeedVideo>> videos(VideoForm form,
            @Parameter(description = "`kind:id`, as `GET /posts` takes it.") String about, Boolean official,
            @Min(0) @Max(MAX_PAGE) int page, @Min(1) @Max(MAX_VIDEOS) int size);

    @Operation(operationId = "feedApi_video", summary = "One video of the feed", description = "Public. A video by its YouTube id: any published video of the library, or one of the creators' newest; `LIBRARY_VIDEO_NOT_FOUND` otherwise.")
    ResponseEntity<FeedVideo> video(String youtubeId);

    @Operation(operationId = "feedApi_next", summary = "What to watch after a video", description = "Public. Long videos: first episodes of the same show, then videos of the same heroes, then of the same channel, the newer first; one channel fills at most half of the list while others have videos.")
    ResponseEntity<FeedVideos> next(String youtubeId, @Min(1) @Max(MAX_NEXT) int size);

    @Operation(operationId = "feedApi_live", summary = "What the channels broadcast", description = "Public. `live`: broadcasts on now of the official channels and of the creators, and those a page announced, the most watched first; `id` is the YouTube id, null for a broadcast elsewhere, which its page shows. `upcoming`: those due within a week, the soonest first. `ended`: recordings of the last three days, the newer first. Read again at most every five minutes, behind the answer; `checkedAt` is when, null until the first reading after a start of the service.")
    ResponseEntity<LiveNow> live();

    @Operation(operationId = "feedApi_officialVideos", summary = "Videos of the official channels of a region", description = "Public. Newest first, without broadcasts: the Vietnamese channels from the video library (ADR-047), up to 40 long videos and 20 Shorts of each other official channel, read every hour. `region` is the two-letter code of the channel's region, or `GLOBAL` for the channels of no single one; without it every region is there. `channel` is a channel's YouTube id.")
    ResponseEntity<PageSlice<FeedVideo>> officialVideos(VideoForm form,
            @Pattern(regexp = "[A-Z]{2}|GLOBAL") String region, @Pattern(regexp = "UC[\\w-]{22}") String channel,
            @Min(0) @Max(MAX_PAGE) int page, @Min(1) @Max(MAX_VIDEOS) int size);

    @Operation(operationId = "feedApi_officialChannels", summary = "The official channels of every region", description = "Public. The channels of the organizations' pages that put something out within a year, the most subscribed first: {channel,subscribers,latestAt}. The Vietnamese ones alone, without counts, until the first reading after a start of the service.")
    ResponseEntity<OfficialChannels> officialChannels();

    @Operation(operationId = "feedApi_pages", summary = "Pages that published lately", description = "Public. Up to 24 pages by the time of their latest post or upload; an official page with something from the last day comes first.")
    ResponseEntity<ActivePages> pages();

    @Operation(operationId = "feedApi_topics", summary = "What people talk about", description = "Public. Up to 8 heroes that at least three channels, pages or members named within a week, in a video's title or as the subject of a post.")
    ResponseEntity<Topics> topics();
}
