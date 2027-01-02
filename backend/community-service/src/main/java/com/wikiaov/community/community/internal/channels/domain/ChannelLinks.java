package com.wikiaov.community.community.internal.channels.domain;

import com.wikiaov.community.community.internal.domain.PageContent.Link;
import java.util.ArrayList;
import java.util.List;

/** The YouTube channels among a page's links. The first of them is the page's channel: the one its videos come from. */
public final class ChannelLinks {
    private ChannelLinks() {
    }

    /** Whether one of the links leads to the channel, however it is written. */
    public static boolean names(List<Link> links, ChannelAddress channel) {
        return links.stream().anyMatch(link -> leadsTo(link, channel));
    }

    /**
     * The links with {@code channel} as the page's channel. It takes the place of the one before, which stays right
     * after it, or goes when {@code replace} says so. A page without a channel gets it as its first link.
     */
    public static List<Link> withLead(List<Link> links, ChannelAddress channel, boolean replace) {
        var others = new ArrayList<>(links.stream().filter(link -> !leadsTo(link, channel)).toList());
        int lead = 0;
        while (lead < others.size() && ChannelAddress.of(others.get(lead).url()).isEmpty()) {
            lead++;
        }
        boolean hadChannel = lead < others.size();

        if (hadChannel && replace) {
            others.remove(lead);
        }
        others.add(hadChannel ? lead : 0, new Link("YouTube", channel.url(), true));
        return List.copyOf(others);
    }

    private static boolean leadsTo(Link link, ChannelAddress channel) {
        return ChannelAddress.of(link.url()).filter(address -> address.key().equals(channel.key())).isPresent();
    }
}
