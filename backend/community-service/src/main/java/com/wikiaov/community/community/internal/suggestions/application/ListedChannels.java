package com.wikiaov.community.community.internal.suggestions.application;

import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.channels.domain.ChannelLinks;
import com.wikiaov.community.community.internal.channels.domain.KnownChannel;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import java.util.List;
import org.springframework.stereotype.Component;

/** Tells which pages have a channel already, so that one channel does not end up on two pages by a suggestion. */
@Component
class ListedChannels {
    private final PageRepository pages;

    ListedChannels(PageRepository pages) {
        this.pages = pages;
    }

    /** Pages whose readers see the channel or whose draft names it, published pages first. */
    List<PageRecord> pagesWith(KnownChannel channel) {
        return pages.linkingYouTube().stream()
                .filter(page -> shows(page, channel) || ChannelLinks.names(page.getContent().links(), channel))
                .toList();
    }

    /** Whether readers of the page see the channel. */
    static boolean shows(PageRecord page, KnownChannel channel) {
        return page.getPublishedContent() != null && ChannelLinks.names(PageChannels.shownLinks(page), channel);
    }
}
