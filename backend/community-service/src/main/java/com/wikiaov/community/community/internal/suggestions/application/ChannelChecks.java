package com.wikiaov.community.community.internal.suggestions.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.ChannelCard;
import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.channels.domain.KnownChannel;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.ChannelCheck;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.ListedPage;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;

/**
 * Finds out which channel a link names, before and when it is suggested, so that a channel the site has is known again
 * whichever way its link is written. Without a transaction, as YouTube may take its time.
 */
@Service
public class ChannelChecks {
    /** Links an account may have YouTube asked about in a day: the quota serves every reader of the site. */
    static final int MAX_READS = 60;
    private final PageChannels channels;
    private final ListedChannels listed;
    private final Cache<String, AtomicInteger> reads = Caffeine.newBuilder().expireAfterWrite(Duration.ofDays(1))
            .maximumSize(10_000).build();

    ChannelChecks(PageChannels channels, ListedChannels listed) {
        this.channels = channels;
        this.listed = listed;
    }

    /** What the sender should know of the link they gave. */
    public ChannelCheck check(String url) {
        var actor = CommunityActor.require();
        var written = channelAt(url);
        var pages = pagesShowing(KnownChannel.of(written));
        if (!pages.isEmpty()) {
            return new ChannelCheck(true, null, pages);
        }

        var answer = ask(actor, written);
        if (answer == null) {
            return new ChannelCheck(null, null, List.of());
        }
        return answer.map(card -> {
            var found = pagesShowing(told(written, card));
            return new ChannelCheck(true, found.isEmpty() ? card : null, found);
        }).orElseGet(() -> new ChannelCheck(false, null, List.of()));
    }

    /** The channel a link names, under every address YouTube tells of it. */
    public KnownChannel known(String url) {
        var actor = CommunityActor.require();
        var written = channelAt(url);
        var answer = ask(actor, written);
        return answer == null || answer.isEmpty() ? KnownChannel.of(written) : told(written, answer.get());
    }

    /** What YouTube answers, empty for no such channel; null when it cannot be asked now or for this account. */
    private @Nullable Optional<ChannelCard> ask(CommunityActor actor, ChannelAddress address) {
        if (reads.get(actor.key(), first -> new AtomicInteger()).incrementAndGet() > MAX_READS) {
            return null;
        }
        try {
            return channels.card(address);
        } catch (ApiException failure) {
            return null;
        }
    }

    private List<ListedPage> pagesShowing(KnownChannel channel) {
        // A draft is no reason the reader can see, so only the administrator hears about it.
        return listed.pagesWith(channel).stream().filter(page -> ListedChannels.shows(page, channel))
                .map(page -> new ListedPage(page.getId(), page.getCode(), page.getKind(), page.getContent().name()))
                .toList();
    }

    private static KnownChannel told(ChannelAddress written, ChannelCard card) {
        return KnownChannel.told(written, card.id(), card.handle());
    }

    private static ChannelAddress channelAt(String url) {
        PageChecks.text(url, PageRules.MAX_URL, true);
        return ChannelAddress.of(url).orElseThrow(
                () -> new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_NO_CHANNEL,
                        "The link does not lead to a YouTube channel."));
    }
}
