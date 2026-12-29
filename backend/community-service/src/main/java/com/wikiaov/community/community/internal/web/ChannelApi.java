package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Origins;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannelList;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.VideoPage;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;

@Tag(name = "pages")
public interface ChannelApi {
    @Operation(operationId = "channelApi_channel", summary = "YouTube channel of a page", description = "Public. The YouTube channel behind one of a published page's links, given as `url` exactly as the page lists it: its name, handle, pictures and counts (from the YouTube Data API, absent when it is off) and its newest uploads (from the channel feed). `more` says whether older uploads can be asked for. Answers are kept up to a day for the channel and 30 minutes for the videos.", responses = {
            @ApiResponse(responseCode = "200", description = "The channel with its newest uploads.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "`url` is missing or too long, or the query has an unknown parameter.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "404", description = "`PAGE_NOT_FOUND`: no such published page. `CHANNEL_NOT_FOUND`: the page has no such link, the link is not a YouTube channel, or YouTube has no channel there.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "503", description = "`CHANNEL_UNAVAILABLE`: YouTube cannot be read now, or the channel is linked by a handle while the Data API is off or its quota is spent.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    ResponseEntity<Channel> channel(UUID id, @Parameter(description = "The link, as the page lists it.") String url);

    @Operation(operationId = "channelApi_channels", summary = "YouTube channels of several pages", description = "Public. For lists such as the creators': the channel of each published page of `ids` (at most 100, comma separated or repeated), read from the page's first link that names a YouTube channel, as the single channel answer gives it. `url` is that link. A page that is not published or links no channel is left out; `channel` is null when the channel cannot be read now or YouTube does not know it. Channels not kept yet are read side by side, so the list costs one request.", responses = {
            @ApiResponse(responseCode = "200", description = "The pages' channels, in the order asked.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "`ids` is missing, malformed or lists more than 100 pages, or the query has an unknown parameter.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    ResponseEntity<PageChannelList> channels(
            @Parameter(description = "Page ids, comma separated or repeated.") List<UUID> ids);

    @Operation(operationId = "channelApi_videos", summary = "Uploads of a page's YouTube channel", description = "Public. Uploads of the channel behind one of the page's links, newest first, 24 at a time, from the YouTube Data API. `form` keeps those of one shape, which the channel's page lists apart: `VIDEO` long videos, `SHORT` Shorts, `LIVE` broadcasts that are on or over; without it every upload is there. Without `pageToken` the list starts from the newest upload, so it repeats the videos of the channel answer; clients drop the ones they already show. `nextPageToken` asks for the next part of the same list and is absent at the end.", responses = {
            @ApiResponse(responseCode = "200", description = "A part of the uploads.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "`url` is missing or too long, `form` is unknown, `pageToken` is malformed, or the query has an unknown parameter.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "404", description = "As for the channel.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "503", description = "`CHANNEL_UNAVAILABLE`: the Data API is off, its quota is spent or YouTube cannot be read now.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    ResponseEntity<VideoPage> videos(UUID id, @Parameter(description = "The link, as the page lists it.") String url,
            @Parameter(description = "The shape of the uploads; every one when absent.") UploadForm form,
            @Parameter(description = "The `nextPageToken` of the previous part.") String pageToken);

    @Operation(operationId = "channelApi_origins", summary = "Who published match videos", description = "Admin (`tournament:read`). The channel that published each YouTube video of `ids` (at most 50 ids of 11 characters), and the channel id each link of `channels` names (at most 10). Editors compare them so that the video a match or game keeps as `sourceUrl`, the one its time marks refer to, is the organizer's own broadcast. A private, removed or unknown video and a link that names no channel are left out. A link by channel id is answered without YouTube; a video or a link by handle costs one Data API unit the first time and is kept a day (a video not found, an hour).", responses = {
            @ApiResponse(responseCode = "200", description = "The videos and channels that were found.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "Too many ids or links, a malformed id, or an unknown parameter.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "503", description = "`CHANNEL_UNAVAILABLE`: the Data API is off, today's share of its quota is spent or YouTube cannot be read now.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    Origins origins(@Parameter(description = "YouTube video ids, comma separated or repeated.") List<String> ids,
            @Parameter(description = "YouTube channel links, repeated.") List<String> channels);
}
