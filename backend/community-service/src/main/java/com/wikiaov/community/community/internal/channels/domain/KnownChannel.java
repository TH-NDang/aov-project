package com.wikiaov.community.community.internal.channels.domain;

import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * One YouTube channel under every address known of it, so that it is the same channel whichever way a link is written:
 * {@code written} as somebody gave it, {@code shown} by its handle and {@code lasting} by its id, which a renamed
 * channel keeps. Until YouTube told the last two, they are the written one.
 */
public record KnownChannel(
        ChannelAddress written,
        ChannelAddress shown,
        ChannelAddress lasting
) {
    /** A channel of which only the link is known. */
    public static KnownChannel of(ChannelAddress written) {
        return new KnownChannel(written, written, written);
    }

    /** A channel YouTube was asked about. */
    public static KnownChannel told(ChannelAddress written, String id, @Nullable String handle) {
        var shown = handle == null ? null : ChannelAddress.of("https://www.youtube.com/" + handle).orElse(null);
        return new KnownChannel(written, shown == null ? written : shown,
                new ChannelAddress(ChannelAddress.Kind.ID, id));
    }

    /** The channel that {@link #url()} and {@link #key()} were taken from. */
    public static KnownChannel kept(String url, String key) {
        var lasting = ChannelAddress.ofKey(key);
        var shown = ChannelAddress.of(url).orElse(lasting);
        return new KnownChannel(shown, shown, lasting);
    }

    /** Whether the link leads to this channel. */
    public boolean isAt(String link) {
        return ChannelAddress.of(link).map(ChannelAddress::key)
                .filter(key -> Stream.of(written, shown, lasting).map(ChannelAddress::key).anyMatch(key::equals))
                .isPresent();
    }

    /** The address people read. */
    public String url() {
        return shown.url();
    }

    /** The same for everyone who means this channel, as far as YouTube could be asked. */
    public String key() {
        return lasting.key();
    }
}
