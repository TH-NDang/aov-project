package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.ChannelCheck;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Decision;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.SuggestedChannel;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Suggestion;
import com.wikiaov.community.community.internal.suggestions.domain.SuggestedPerson;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ProblemDetail;

/** YouTube channels readers suggest and administrators answer (ADR-109). */
@Tag(name = "pages")
public interface ChannelSuggestionApi {
    record ChannelWrite(
            String url,
            @Nullable String note
    ) {
    }

    record NominationWrite(
            String name,
            SuggestedPerson person,
            @Nullable String country,
            String url,
            @Nullable String note
    ) {
    }

    @Operation(operationId = "channelSuggestionApi_check", summary = "Look up a channel before suggesting it", description = "Account. Which YouTube channel the link at `url` names and the published pages that show it already, whichever way their link is written. `exists` is false when YouTube has no channel there, and null when YouTube cannot be asked now or the account asked about too many links today.", responses = {
            @ApiResponse(responseCode = "200", description = "The channel and its pages.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "422", description = "`CHANNEL_SUGGESTION_NO_CHANNEL`: the link leads to no YouTube channel.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    ChannelCheck check(String url);

    @Operation(operationId = "channelSuggestionApi_suggest", summary = "Suggest a channel for a page", description = "Account. Suggests the YouTube channel at `url` for a published page: another one than the page lists, or its first. The link is kept without what a shared link carries beside the channel.", responses = {
            @ApiResponse(responseCode = "200", description = "The suggestion, waiting for its answer.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "`PAGE_NOT_FOUND`: no such published page.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "409", description = "`CHANNEL_SUGGESTION_LISTED`: a page has the channel already, named by `pageCode`, `pageKind` and `pageName`. `CHANNEL_SUGGESTION_WAITING`: the account waits for an answer about it.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "422", description = "`CHANNEL_SUGGESTION_NO_CHANNEL`: the link names no YouTube channel. `PAGE_INVALID_CONTENT`: a text is missing or too long.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "429", description = "`CHANNEL_SUGGESTION_TOO_MANY`: the account waits for `limit` answers.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    Suggestion suggest(UUID id, ChannelWrite body);

    @Operation(operationId = "channelSuggestionApi_nominate", summary = "Nominate a person without a page", description = "Account. Names a creator or a player the site has no page of, with the region they belong to and their YouTube channel.", responses = {
            @ApiResponse(responseCode = "200", description = "The nomination, waiting for its answer.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "409", description = "`CHANNEL_SUGGESTION_LISTED`: a page has the channel already, named by `pageCode`, `pageKind` and `pageName`. `CHANNEL_SUGGESTION_WAITING`: the account waits for an answer about it.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "422", description = "`CHANNEL_SUGGESTION_NO_CHANNEL`: the link names no YouTube channel. `PAGE_INVALID_CONTENT`: a text is missing or too long.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "429", description = "`CHANNEL_SUGGESTION_TOO_MANY`: the account waits for `limit` answers.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    Suggestion nominate(NominationWrite body);

    @Operation(operationId = "channelSuggestionApi_mine", summary = "List what the account suggested", description = "Account. Every channel and person the account suggested, newest first, with the answer where there is one.", responses = {
            @ApiResponse(responseCode = "200", description = "The suggestions.", useReturnTypeSchema = true)
    })
    List<Suggestion> mine();

    @Operation(operationId = "channelSuggestionApi_waiting", summary = "List suggestions to answer", description = "Admin (`tournament:publish`). The suggestions without an answer, oldest first. Several accounts may suggest one channel for one page; they share `pageId` and `channelKey` and are answered together.", responses = {
            @ApiResponse(responseCode = "200", description = "A page of suggestions.", useReturnTypeSchema = true)
    })
    PageSlice<Suggestion> waiting(@Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "channelSuggestionApi_channel", summary = "Look at a suggested channel", description = "Admin (`tournament:publish`). The channel as YouTube tells it, with its newest uploads, and the pages that link to it already, drafts included. `channel` is null when YouTube has none there or cannot be read now.", responses = {
            @ApiResponse(responseCode = "200", description = "The channel and its pages.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "`CHANNEL_SUGGESTION_NOT_FOUND`: no such suggestion.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    SuggestedChannel channel(UUID id);

    @Operation(operationId = "channelSuggestionApi_decide", summary = "Answer a suggestion", description = "Admin (`tournament:publish`; a nomination also needs `tournament:write`). Approved, the channel leads the page's YouTube links at once, in the draft and in what readers see; `replace` removes the one before. An approved nomination makes and publishes the person's page from `page`. Refused, `resolution` tells the sender why. Everyone who suggested the same channel for the same page gets the same answer and a notification.", responses = {
            @ApiResponse(responseCode = "200", description = "The answered suggestion.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "`CHANNEL_SUGGESTION_NOT_FOUND`: no such suggestion.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "409", description = "`CHANNEL_SUGGESTION_ANSWERED`: it was answered before. `CHANNEL_SUGGESTION_LISTED`: a page has the nominated channel already. Or the name or address of the new page is taken.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class))),
            @ApiResponse(responseCode = "422", description = "`PAGE_INVALID_CONTENT`: a refusal without words, or a nomination without a valid page.", content = @Content(mediaType = "application/problem+json", schema = @Schema(implementation = ProblemDetail.class)))
    })
    Suggestion decide(UUID id, Decision body);
}
