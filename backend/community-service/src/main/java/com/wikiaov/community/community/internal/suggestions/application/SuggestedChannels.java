package com.wikiaov.community.community.internal.suggestions.application;

import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.domain.KnownChannel;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Listing;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.SuggestedChannel;
import com.wikiaov.community.community.internal.suggestions.persistence.ChannelSuggestionRepository;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

/** Shows an administrator the channel behind a suggestion. Without a transaction, as YouTube may take its time. */
@Service
public class SuggestedChannels {
    private final ChannelSuggestionRepository suggestions;
    private final PageChannels channels;
    private final ListedChannels listed;

    SuggestedChannels(ChannelSuggestionRepository suggestions, PageChannels channels, ListedChannels listed) {
        this.suggestions = suggestions;
        this.channels = channels;
        this.listed = listed;
    }

    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public SuggestedChannel read(UUID suggestionId) {
        var row = suggestions.findById(suggestionId).orElseThrow(ChannelSuggestions::missing);
        var suggested = KnownChannel.kept(row.getUrl(), row.getChannelKey());
        var channel = channels.reviewed(suggested.lasting());
        // A page may link to the channel by its id while the sender wrote its handle, or the other way round.
        var known = channel == null
                ? suggested
                : KnownChannel.told(suggested.shown(), channel.id(), channel.handle());

        return new SuggestedChannel(channel,
                listed.pagesWith(known).stream().map(SuggestedChannels::listing).toList());
    }

    private static Listing listing(PageRecord page) {
        return new Listing(page.getId(), page.getContent().name(), page.getPublishedContent() != null);
    }
}
