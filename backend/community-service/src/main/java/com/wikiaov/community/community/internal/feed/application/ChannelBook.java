package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.application.PageViews.PageCard;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannel;
import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.domain.ChannelRegion;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;

/**
 * The YouTube channels the site lists: the official one of each region, which its organizations' pages link to, and the
 * creators'. The channels are kept by {@link PageChannels}, so reading them here costs no more of the quota than
 * readers opening the list of channels; it may wait for YouTube, so only a {@link KeptReading} asks for them.
 */
class ChannelBook {
    /** Pages of one side read at most, as many as two requests for channels may name. */
    static final int MAX_PAGES = 200;
    private static final int CHUNK = 100;
    private static final String CREATOR = "CREATOR";

    private final PageRepository pages;
    private final PageProfiles profiles;
    private final PageChannels channels;

    ChannelBook(PageRepository pages, PageProfiles profiles, PageChannels channels) {
        this.pages = pages;
        this.profiles = profiles;
        this.channels = channels;
    }

    List<ListedChannel> official() {
        return listed(Kind.ORGANIZATION, "", true);
    }

    List<ListedChannel> creators() {
        return listed(Kind.PERSON, CREATOR, false);
    }

    private List<ListedChannel> listed(Kind kind, String role, boolean official) {
        var ids = pages.search(kind.name(), List.of(kind.name()), "", role, "", true, PageRequest.of(0, MAX_PAGES))
                .map(PageRecord::getId).getContent();
        var cards = profiles.cards(ids);

        var found = new ArrayList<ListedChannel>();
        for (int from = 0; from < ids.size(); from += CHUNK) {
            for (var read : channels.channels(ids.subList(from, Math.min(ids.size(), from + CHUNK)))) {
                var card = cards.get(read.pageId());
                if (read.channel() != null && card != null) {
                    found.add(new ListedChannel(channel(read, card, official), read.channel()));
                }
            }
        }
        return List.copyOf(found);
    }

    private static FeedChannel channel(PageChannel read, PageCard card, boolean official) {
        return new FeedChannel(read.channel().id(), card.name(), picture(card, read.channel().avatarUrl()),
                read.channel().url(), official, read.pageId(), card.code(), ChannelRegion.of(card.country()));
    }

    /** The picture of a channel's page, or the channel's own where the page has none. */
    static @Nullable String picture(PageCard card, @Nullable String own) {
        return card.avatarUrl() == null || card.avatarUrl().isBlank() ? own : card.avatarUrl();
    }

    /** A channel as the feed names it, with what was read of it from YouTube. */
    record ListedChannel(
            FeedChannel channel,
            Channel read
    ) {
    }
}
