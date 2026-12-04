package com.wikiaov.community.community.internal.channels.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.tournament.BroadcastChannels;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Predicate;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Reads the uploads of the channels that broadcast tournaments (ADR-049). The free feed gives the newest uploads; the
 * channel's uploads list, a Data API unit a page, reaches back to the start of a tournament once and then only to the
 * newest upload already seen. Details (description, start of a stream) are read for the uploads the caller wants, a
 * unit for fifty, and kept: a finished video for a day, a stream that is on or announced for a few minutes. Everything
 * is kept in memory; after a restart a channel is read back again once.
 */
public class BroadcastChannelReader implements BroadcastChannels {
    /** Uploads of one page of the uploads list. */
    static final int PAGE_SIZE = 50;
    /** Pages of the uploads list read in one call at most: a busy channel posts some thirty uploads a day. */
    static final int MAX_PAGES = 30;
    /** Data API units left each day for readers of channel panels and Admin. */
    static final int KEEP_FREE = 1000;
    static final Duration DONE_KEPT = Duration.ofDays(1);
    /** How long what is said about a stream that is on or announced is kept before it is read again. */
    static final Duration LIVE_KEPT = Duration.ofMinutes(5);
    private static final Logger LOG = LoggerFactory.getLogger(BroadcastChannelReader.class);

    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final PageRepository pages;
    private final Clock clock;
    private final Cache<String, Listing> listings = Caffeine.newBuilder().expireAfterAccess(Duration.ofDays(3))
            .maximumSize(200).build();
    private final Cache<String, Kept> details = Caffeine.newBuilder().expireAfterWrite(DONE_KEPT)
            .maximumSize(20_000).build();
    private final Cache<String, Optional<ChannelFacts>> facts = Caffeine.newBuilder().expireAfterWrite(DONE_KEPT)
            .maximumSize(500).build();

    BroadcastChannelReader(YouTubeSource source, YouTubeBudget budget, PageRepository pages, Clock clock) {
        this.source = source;
        this.budget = budget;
        this.pages = pages;
        this.clock = clock;
    }

    @Override
    public boolean available() {
        return source.dataApi();
    }

    @Override
    public List<String> pageLinks(UUID pageId) {
        var page = pages.findById(pageId).orElse(null);
        if (page == null) {
            return List.of();
        }
        var links = new LinkedHashSet<String>();
        Stream.of(page.getPublishedContent(), page.getContent()).filter(Objects::nonNull)
                .flatMap(content -> content.links().stream()).map(PageContent.Link::url)
                .filter(url -> url != null && ChannelAddress.of(url).isPresent()).forEach(links::add);
        return List.copyOf(links);
    }

    @Override
    public List<Channel> channels(List<String> urls) {
        var found = new LinkedHashMap<String, Channel>();
        for (var url : urls) {
            var address = ChannelAddress.of(url).orElse(null);
            if (address == null) {
                continue;
            }
            var known = facts(address);
            if (known.isPresent()) {
                found.putIfAbsent(known.get().id(), new Channel(known.get().id(), known.get().title()));
            } else if (address.kind() == ChannelAddress.Kind.ID) {
                found.putIfAbsent(address.value(), new Channel(address.value(), address.value()));
            }
        }
        return List.copyOf(found.values());
    }

    @Override
    public Uploads uploads(String channelId, Instant since, Predicate<String> wanted) {
        if (!source.dataApi()) {
            return new Uploads(List.of(), false, "The YouTube Data API is off.");
        }
        var listing = listings.get(channelId, id -> new Listing());
        String error = null;
        synchronized (listing) {
            try {
                read(channelId, listing, since);
            } catch (Spent spent) {
                error = "Today's share of the YouTube Data API is spent.";
            } catch (Unavailable failure) {
                if (failure.quota()) {
                    budget.exhaust();
                }
                error = failure.getMessage();
                LOG.warn("Uploads of {} could not be read: {}", channelId, error);
            }

            var chosen = listing.uploads.values().stream().filter(upload -> !upload.publishedAt().isBefore(since))
                    .filter(upload -> wanted.test(upload.title()))
                    .sorted(Comparator.comparing(Upload::publishedAt).reversed()).toList();
            try {
                describe(chosen);
            } catch (Spent spent) {
                error = error == null ? "Today's share of the YouTube Data API is spent." : error;
            } catch (Unavailable failure) {
                if (failure.quota()) {
                    budget.exhaust();
                }
                error = error == null ? failure.getMessage() : error;
            }

            var title = listing.title == null ? channelId : listing.title;
            var videos = new ArrayList<BroadcastChannels.Broadcast>();
            for (var upload : chosen) {
                var kept = details.getIfPresent(upload.id());
                if (kept != null) {
                    videos.add(broadcast(channelId, title, kept.facts()));
                }
            }
            boolean complete = listing.reachedBack != null && !listing.reachedBack.isAfter(since) && error == null;
            return new Uploads(videos, complete, error);
        }
    }

    /**
     * New uploads from the feed; the uploads list when the feed cannot tell (it failed, or every upload it lists is
     * new), and back to {@code since} the first time.
     */
    private void read(String channelId, Listing listing, Instant since) {
        boolean gap = true;
        try {
            var feed = source.feed(channelId);
            if (feed.isPresent()) {
                listing.title = feed.get().title().isBlank() ? listing.title : feed.get().title();
                var listed = feed.get().uploads();
                gap = listed.isEmpty() || listed.stream().noneMatch(upload -> listing.uploads.containsKey(upload.id()));
                listed.forEach(upload -> listing.uploads.putIfAbsent(upload.id(), upload));
            }
        } catch (Unavailable failure) {
            LOG.info("Feed of {} could not be read, reading its uploads list: {}", channelId, failure.getMessage());
        }

        var playlist = "UU" + channelId.substring(2);
        int pages = 0;
        if (gap && listing.reachedBack != null) {
            // Newer uploads than the feed shows: down from the top until one already seen.
            String token = null;
            for (; pages < MAX_PAGES; pages++) {
                var found = page(playlist, token, listing);
                if (found == null || found.known() || found.next() == null) {
                    break;
                }
                token = found.next();
            }
        }

        if (listing.reachedBack != null && !listing.reachedBack.isAfter(since)) {
            return;
        }
        // Back to the start of the tournament, from where an earlier call stopped.
        String token = listing.backToken;
        for (; pages < MAX_PAGES; pages++) {
            var found = page(playlist, token, listing);
            if (found == null || found.next() == null || found.oldest() == null || found.oldest().isBefore(since)) {
                listing.reachedBack = since;
                listing.backToken = null;
                return;
            }
            token = found.next();
            listing.backToken = token;
        }
    }

    /** One page of the uploads list, added to the listing; null when the list does not exist. */
    private @Nullable Page page(String playlist, @Nullable String token, Listing listing) {
        spend();
        var found = source.playlist(playlist, token, PAGE_SIZE);
        if (found.isEmpty()) {
            return null;
        }
        boolean known = false;
        Instant oldest = null;
        for (var upload : found.get().uploads()) {
            known |= listing.uploads.putIfAbsent(upload.id(), upload) != null;
            oldest = oldest == null || upload.publishedAt().isBefore(oldest) ? upload.publishedAt() : oldest;
        }
        return new Page(known, oldest, found.get().nextPageToken());
    }

    private record Page(
            boolean known,
            @Nullable Instant oldest,
            @Nullable String next
    ) {
    }

    /** Reads the details of uploads not known yet, and of streams that are on or announced, fifty at a time. */
    private void describe(List<Upload> uploads) {
        var now = clock.instant();
        var asked = uploads.stream().map(Upload::id).filter(id -> {
            var kept = details.getIfPresent(id);
            return kept == null || (kept.facts().broadcast() != null && kept.readAt().plus(LIVE_KEPT).isBefore(now));
        }).toList();
        for (int from = 0; from < asked.size(); from += PAGE_SIZE) {
            spend();
            var part = asked.subList(from, Math.min(asked.size(), from + PAGE_SIZE));
            for (var fact : source.videos(part)) {
                details.put(fact.id(), new Kept(fact, now));
            }
        }
    }

    private Optional<ChannelFacts> facts(ChannelAddress address) {
        var known = facts.getIfPresent(address.key());
        if (known != null) {
            return known;
        }
        if (!source.dataApi() || !budget.spend(KEEP_FREE)) {
            return Optional.empty();
        }
        try {
            var found = source.channel(address);
            facts.put(address.key(), found);
            return found;
        } catch (Unavailable failure) {
            if (failure.quota()) {
                budget.exhaust();
            }
            return Optional.empty();
        }
    }

    private static BroadcastChannels.Broadcast broadcast(String channelId, String channelTitle, VideoFacts fact) {
        var state = fact.broadcast() == ChannelViews.Broadcast.LIVE
                ? State.LIVE
                : fact.broadcast() == ChannelViews.Broadcast.UPCOMING ? State.UPCOMING : State.DONE;
        return new BroadcastChannels.Broadcast(fact.id(), channelId,
                fact.channelTitle() == null ? channelTitle : fact.channelTitle(), fact.title(),
                fact.description() == null ? "" : fact.description(), fact.publishedAt(), fact.startedAt(),
                fact.durationSeconds(), fact.streamed(), state);
    }

    private void spend() {
        if (!budget.spend(KEEP_FREE)) {
            throw new Spent();
        }
    }

    /** What is known of one channel's uploads, and how far back its uploads list has been read. */
    private static final class Listing {
        final Map<String, Upload> uploads = new LinkedHashMap<>();
        @Nullable
        Instant reachedBack;
        @Nullable
        String backToken;
        @Nullable
        String title;
    }

    private record Kept(
            VideoFacts facts,
            Instant readAt
    ) {
    }

    private static final class Spent extends RuntimeException {
        Spent() {
            super(null, null, false, false);
        }
    }
}
