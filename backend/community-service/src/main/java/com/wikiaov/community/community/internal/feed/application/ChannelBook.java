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
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;

/**
 * The YouTube channels the site lists: the official one of each region, which its organizations' pages link to, and
 * those of people, creators and players. The channels are kept by {@link PageChannels}, so reading them here costs no more of the quota than
 * readers opening the list of channels; it may wait for YouTube, so only a {@link KeptReading} asks for them.
 */
class ChannelBook {
    /** Pages read from the database at once. */
    static final int PAGE = 200;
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

    /** The channels of the creators, then those of the players. */
    List<ListedChannel> people() {
        return Stream.concat(listed(Kind.PERSON, CREATOR, false).stream(), listed(Kind.PLAYER, "", false).stream())
                .toList();
    }

    private List<ListedChannel> listed(Kind kind, String role, boolean official) {
        var ids = withChannel(kind, role);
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

    /** The published pages that link to YouTube; most players' do not. */
    private List<UUID> withChannel(Kind kind, String role) {
        var ids = new ArrayList<UUID>();
        Page<PageRecord> part;
        int at = 0;
        do {
            part = pages.search(kind.name(), List.of(kind.name()), "", role, "", true, true,
                    PageRequest.of(at++, PAGE));
            part.stream().map(PageRecord::getId).forEach(ids::add);
        } while (part.hasNext());
        return ids;
    }

    private static FeedChannel channel(PageChannel read, PageCard card, boolean official) {
        return new FeedChannel(read.channel().id(), card.name(), picture(card, read.channel().avatarUrl()),
                read.channel().url(), official, read.pageId(), card.code(), card.kind(),
                ChannelRegion.of(card.country()));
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
