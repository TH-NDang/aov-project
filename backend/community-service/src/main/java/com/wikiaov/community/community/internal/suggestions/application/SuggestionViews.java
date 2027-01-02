package com.wikiaov.community.community.internal.suggestions.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.ChannelCard;
import com.wikiaov.community.community.internal.domain.ClaimStatus;
import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import com.wikiaov.community.community.internal.suggestions.domain.SuggestedPerson;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Suggested channels as their senders and the administrators see them (ADR-109). */
public final class SuggestionViews {
    private SuggestionViews() {
    }

    /**
     * A suggested channel. {@code name} is the page's name, or that of a nominated person without a page yet; only the
     * latter has {@code person}. {@code channelKey} is the same for every way to write one channel.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Suggestion(
            UUID id,
            @Nullable UUID pageId,
            @Nullable String pageCode,
            @Nullable Kind pageKind,
            String name,
            @Nullable SuggestedPerson person,
            @Nullable String country,
            String url,
            String channelKey,
            @Nullable String note,
            String sender,
            ClaimStatus status,
            @Nullable String resolution,
            Instant createdAt
    ) {
    }

    /**
     * What a suggested channel is, for who answers: the channel as YouTube tells it, null when it cannot be read now or
     * there is none, and the pages, drafts included, that link to it already.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record SuggestedChannel(
            @Nullable Channel channel,
            List<Listing> listedOn
    ) {
        public SuggestedChannel {
            listedOn = List.copyOf(listedOn);
        }
    }

    public record Listing(
            UUID pageId,
            String name,
            boolean published
    ) {
    }

    /**
     * What a link leads to, told before it is suggested. {@code exists} is null when YouTube cannot be asked now, and
     * {@code channel} is absent then and when a page of the site has it, as that page says who it is.
     */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record ChannelCheck(
            @Nullable Boolean exists,
            @Nullable ChannelCard channel,
            List<ListedPage> listedOn
    ) {
        public ChannelCheck {
            listedOn = List.copyOf(listedOn);
        }
    }

    /** A published page that shows the channel. */
    public record ListedPage(
            UUID pageId,
            String code,
            Kind kind,
            String name
    ) {
    }

    /** The page made for a nominated person: the administrator may correct what the sender wrote. */
    public record NewPage(
            String name,
            String code,
            @Nullable String country
    ) {
    }

    /**
     * An answer. {@code replace} takes the page's channel before away; without it that one stays second. {@code page} is
     * needed to approve a nomination. Words are needed to refuse, as the sender reads them.
     */
    public record Decision(
            boolean approve,
            @Nullable String resolution,
            @Nullable Boolean replace,
            @Nullable NewPage page
    ) {
    }
}
