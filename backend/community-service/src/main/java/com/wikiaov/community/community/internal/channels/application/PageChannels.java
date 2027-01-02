package com.wikiaov.community.community.internal.channels.application;

import com.github.benmanes.caffeine.cache.AsyncLoadingCache;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Channel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.ChannelCard;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.VideoPage;
import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.ApiFieldError;
import com.wikiaov.community.platform.PlatformErrorCode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * The YouTube channels pages link to, shown inside the site (ADR-034). Readers can only ask for a channel that a
 * published page links to, so the quota is spent on the site's own channels; only who suggests another one is told its
 * name, a few times a day (ADR-109). The newest uploads come from the free feed and are completed by the Data API when it is on; older ones come from the Data API alone. Answers are kept: a channel's facts
 * for a day, lists of videos for half an hour; after that the kept answer is still given at once while a new one is
 * read behind it, so readers rarely wait for YouTube. The facts, the newest uploads and the start of each list outlive
 * the running service (ADR-098), so its start does not make readers wait either.
 */
@Service
public class PageChannels {
    /** Uploads in one page of older videos. */
    static final int PAGE_SIZE = 24;
    /** Uploads asked of the Data API when the feed cannot be read, as many as the feed lists. */
    static final int FEED_SIZE = 15;
    /** How long a request that failed waits before YouTube is asked again for it. */
    static final Duration FAILURE_PAUSE = Duration.ofMinutes(1);
    static final int MAX_URL = 2048;
    /** The longest page token the Data API hands out is far below this. */
    static final int MAX_PAGE_TOKEN = 200;
    /** Pages whose channels one request may ask for. */
    static final int MAX_PAGES = 100;
    /** Channels read from YouTube side by side for one list, so slow answers do not wait for each other. */
    static final int SIDE_BY_SIDE = 12;
    /**
     * A list of videos older than its lifetime is still answered at once while a new one is read behind it, for up to
     * a day; only a reader after that waits for YouTube.
     */
    static final Duration STALE_VIDEOS = Duration.ofDays(1);
    /** The same for a channel's name, pictures and counts, for up to a week. */
    static final Duration STALE_FACTS = Duration.ofDays(7);
    /** YouTube is read on threads of their own, as reading it mostly waits. */
    private static final Executor READS = Executors.newVirtualThreadPerTaskExecutor();
    private static final Logger LOG = LoggerFactory.getLogger(PageChannels.class);
    private final PageAccess access;
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final KeptAnswers stored;
    private final Lasting<ChannelFacts> channels;
    private final Lasting<Newest> newest;
    /** The first part of each list of a channel by its shape, which its page on the site opens with. */
    private final Lasting<VideoPage> starts;
    private final Cache<String, VideoPage> pages;
    private final Cache<String, Boolean> failures;

    PageChannels(PageAccess access, YouTubeSource source, YouTubeBudget budget, YouTubeSettings settings,
            KeptAnswers stored) {
        this.access = access;
        this.source = source;
        this.budget = budget;
        this.stored = stored;
        this.channels = new Lasting<>("channels", ChannelFacts.class, settings.channelTtl(), STALE_FACTS,
                key -> api(() -> source.channel(ChannelAddress.ofKey(key))));
        this.newest = new Lasting<>("newest", Newest.class, settings.videosTtl(), STALE_VIDEOS,
                id -> Optional.of(readNewest(id)));
        this.starts = new Lasting<>("starts", VideoPage.class, settings.videosTtl(), STALE_VIDEOS, key -> {
            var parts = key.split("/", 2);
            return Optional.of(part(parts[1], UploadForm.valueOf(parts[0]), null));
        });
        this.pages = Caffeine.newBuilder().expireAfterWrite(settings.videosTtl()).maximumSize(5_000).build();
        this.failures = Caffeine.newBuilder().expireAfterWrite(FAILURE_PAUSE).maximumSize(5_000).build();
    }

    /** The channel behind one of the page's links, with its newest uploads. */
    public Channel channel(UUID pageId, String url) {
        return read(linked(pageId, url));
    }

    /**
     * The channels of several pages in one answer, for lists such as the creators': each page's first link that names
     * a YouTube channel, read as {@link #channel} reads it. A page that is not published or links no channel is left
     * out; a channel that cannot be read now, or that YouTube does not know, comes without {@code channel}. Channels
     * not kept yet are read side by side, a few at a time.
     */
    public List<PageChannel> channels(List<UUID> pageIds) {
        var ids = new LinkedHashSet<>(pageIds);
        if (ids.isEmpty() || ids.size() > MAX_PAGES) {
            throw invalid("ids", "Between 1 and " + MAX_PAGES + " page ids are needed.");
        }
        var wanted = new ArrayList<Wanted>();
        for (var id : ids) {
            PageRecord page;
            try {
                page = access.published(id);
            } catch (ApiException missing) {
                continue;
            }
            shownLinks(page).stream()
                    .flatMap(link -> ChannelAddress.of(link.url()).map(address -> new Wanted(id, link.url(), address))
                            .stream())
                    .findFirst().ifPresent(wanted::add);
        }

        var gate = new Semaphore(SIDE_BY_SIDE);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var reads = wanted.stream().map(one -> CompletableFuture.supplyAsync(() -> {
                gate.acquireUninterruptibly();
                try {
                    return new PageChannel(one.pageId(), one.url(), readOrNone(one.address()));
                } finally {
                    gate.release();
                }
            }, executor)).toList();
            return reads.stream().map(CompletableFuture::join).toList();
        }
    }

    /**
     * A channel no page links to yet, for an administrator who reviews it; null when YouTube cannot be read now or has
     * no such channel.
     */
    public @Nullable Channel reviewed(ChannelAddress address) {
        return readOrNone(address);
    }

    /**
     * What a channel no page links to yet is called, for somebody who suggests it: its facts alone, one unit unless
     * they are kept. Empty when YouTube has no channel there.
     */
    public Optional<ChannelCard> card(ChannelAddress address) {
        if (!source.dataApi()) {
            throw unavailable("Looking up a channel needs the YouTube Data API, which is off.");
        }
        return channels.get(address.key()).map(facts -> new ChannelCard(facts.id(), facts.title(), facts.handle(),
                facts.avatarUrl(), facts.subscriberCount()));
    }

    private @Nullable Channel readOrNone(ChannelAddress address) {
        try {
            return read(address);
        } catch (ApiException failure) {
            return null;
        }
    }

    private Channel read(ChannelAddress address) {
        var facts = facts(address);
        var id = facts.map(ChannelFacts::id).orElse(address.value());
        var latest = newest(id);

        var shown = facts.orElse(null);
        var title = shown != null ? shown.title() : latest.title();
        boolean more = source.dataApi() && !latest.videos().isEmpty()
                && (shown == null || shown.videoCount() == null || shown.videoCount() > latest.videos().size());
        return new Channel(id, title == null || title.isBlank() ? address.value() : title,
                shown == null ? null : shown.handle(), shown == null ? null : shown.description(),
                shown == null ? null : shown.avatarUrl(), shown == null ? null : shown.bannerUrl(),
                shown == null ? null : shown.subscriberCount(), shown == null ? null : shown.videoCount(),
                "https://www.youtube.com/channel/" + id, latest.videos(), more);
    }

    /**
     * A part of the channel's uploads, from the start of the list when no token is given: of every upload, or of those
     * of one {@code form}.
     */
    public VideoPage videos(UUID pageId, String url, @Nullable UploadForm form, @Nullable String pageToken) {
        if (pageToken != null && (pageToken.length() > MAX_PAGE_TOKEN || !pageToken.matches("[\\w-]*"))) {
            throw invalid("pageToken", "The page token is not one the service handed out.");
        }
        var address = linked(pageId, url);
        if (!source.dataApi()) {
            throw unavailable("Older videos need the YouTube Data API, which is off.");
        }
        var id = facts(address).map(ChannelFacts::id).orElse(address.value());
        var token = pageToken == null || pageToken.isEmpty() ? null : pageToken;

        if (form != null && token == null) {
            return starts.get(form + "/" + id).orElseThrow();
        }
        var key = String.join("|", id, form == null ? "" : form.name(), token == null ? "" : token);
        return cached("pages", pages, key, () -> part(id, form, token));
    }

    private VideoPage part(String channelId, @Nullable UploadForm form, @Nullable String token) {
        var page = api(() -> form == null
                ? source.uploads(channelId, token, PAGE_SIZE)
                : source.playlist(form.listOf(channelId), token, PAGE_SIZE));
        return page.map(found -> new VideoPage(shaped(completed(found.uploads()), form), found.nextPageToken()))
                .orElseGet(() -> new VideoPage(List.of(), null));
    }

    /** Videos marked as the list they come from says; a broadcast that is only announced has nothing to watch yet. */
    private static List<Video> shaped(List<Video> videos, @Nullable UploadForm form) {
        return switch (form) {
            case null -> videos;
            case VIDEO -> videos;
            case SHORT -> videos.stream().map(video -> video.as(true, false)).toList();
            case LIVE -> videos.stream().filter(video -> video.broadcast() != Broadcast.UPCOMING)
                    .map(video -> video.as(false, true)).toList();
        };
    }

    /** The address of a YouTube channel the published page links to; anything else is not found. */
    private ChannelAddress linked(UUID pageId, String url) {
        if (url == null || url.isBlank() || url.length() > MAX_URL) {
            throw invalid("url", "The channel link is missing or too long.");
        }
        boolean linked = shownLinks(access.published(pageId)).stream().anyMatch(link -> url.equals(link.url()));
        return Optional.of(linked).filter(Boolean::booleanValue).flatMap(yes -> ChannelAddress.of(url))
                .orElseThrow(() -> new ApiException(ChannelErrorCode.CHANNEL_NOT_FOUND,
                        "The page does not link to this YouTube channel."));
    }

    /** The links a published page shows: on a community page, the ones its representatives chose. */
    public static List<PageContent.Link> shownLinks(PageRecord page) {
        var content = page.getPublishedContent();
        if (PageAccess.community(page)) {
            content = content.present(page.getPresentation());
        }
        return content.links();
    }

    /**
     * The channel's name, pictures and counts from the Data API. A channel linked by its id can do without them and
     * is then shown from its feed; one linked by a handle cannot be found otherwise.
     */
    private Optional<ChannelFacts> facts(ChannelAddress address) {
        boolean byId = address.kind() == ChannelAddress.Kind.ID;
        if (!source.dataApi()) {
            if (byId) {
                return Optional.empty();
            }
            throw unavailable("A channel linked by its handle needs the YouTube Data API, which is off.");
        }

        Optional<ChannelFacts> facts;
        try {
            facts = channels.get(address.key());
        } catch (ApiException failure) {
            if (byId && failure.getErrorCode() == ChannelErrorCode.CHANNEL_UNAVAILABLE) {
                return Optional.empty();
            }
            throw failure;
        }
        if (facts.isEmpty()) {
            throw new ApiException(ChannelErrorCode.CHANNEL_NOT_FOUND, "YouTube has no channel at this link.");
        }
        return facts;
    }

    /** The newest uploads: the feed, or the start of the uploads list when the feed cannot be read. */
    private Newest newest(String channelId) {
        return newest.get(channelId).orElseThrow();
    }

    private Newest readNewest(String channelId) {
        Optional<YouTubeSource.Feed> feed;
        try {
            feed = source.feed(channelId);
        } catch (Unavailable failure) {
            if (!source.dataApi()) {
                throw failure;
            }
            LOG.warn("YouTube feed of {} could not be read, using the Data API: {}", channelId,
                    failure.getMessage());
            feed = Optional.empty();
        }
        if (feed.isPresent()) {
            return new Newest(feed.get().title(), completed(feed.get().uploads()));
        }
        if (!source.dataApi()) {
            return new Newest(null, List.of());
        }

        var page = api(() -> source.uploads(channelId, null, FEED_SIZE));
        return new Newest(null, page.map(found -> completed(found.uploads())).orElse(List.of()));
    }

    /**
     * Adds what only the Data API knows: length, views and whether a stream is on. When the call succeeds, uploads it
     * does not return are no longer public and are left out; when it cannot be made, the uploads are shown as they are.
     */
    private List<Video> completed(List<Upload> uploads) {
        if (uploads.isEmpty() || !source.dataApi() || !budget.spend()) {
            return uploads.stream().map(upload -> video(upload, null)).toList();
        }

        Map<String, VideoFacts> facts;
        try {
            facts = source.videos(uploads.stream().map(Upload::id).toList()).stream()
                    .collect(Collectors.toMap(VideoFacts::id, Function.identity(), (first, second) -> first));
        } catch (Unavailable failure) {
            noted(failure);
            return uploads.stream().map(upload -> video(upload, null)).toList();
        }
        return uploads.stream().filter(upload -> facts.containsKey(upload.id()))
                .map(upload -> video(upload, facts.get(upload.id()))).toList();
    }

    private static Video video(Upload upload, @Nullable VideoFacts facts) {
        if (facts == null) {
            return new Video(upload.id(), upload.title(), upload.publishedAt(), null, upload.viewCount(), null,
                    upload.shortForm());
        }
        return new Video(upload.id(), facts.title().isBlank() ? upload.title() : facts.title(), upload.publishedAt(),
                facts.durationSeconds(), facts.viewCount() != null ? facts.viewCount() : upload.viewCount(),
                facts.broadcast(), upload.shortForm(), facts.streamed());
    }

    /** One Data API call, when a unit is left today. */
    private <T> T api(Supplier<T> call) {
        if (!budget.spend()) {
            throw new Unavailable("Today's share of the YouTube Data API quota is spent.", false, null);
        }
        return call.get();
    }

    /** The kept answer, or a new one. */
    private <T> T cached(String name, Cache<String, T> cache, String key, Supplier<T> load) {
        var kept = cache.getIfPresent(key);
        return kept != null ? kept : asked(name, key, () -> cache.get(key, ignored -> load.get()));
    }

    /**
     * An answer YouTube is asked for. A request that failed is not made again for {@link #FAILURE_PAUSE}, so YouTube
     * being down does not turn every page view into a call.
     */
    private <T> T asked(String name, String key, Supplier<T> load) {
        var failureKey = name + "|" + key;
        if (failures.getIfPresent(failureKey) != null) {
            throw unavailable("YouTube could not be read a moment ago.");
        }

        try {
            return load.get();
        } catch (Unavailable failure) {
            failures.put(failureKey, true);
            noted(failure);
            throw unavailable("YouTube cannot be read now.");
        }
    }

    private void noted(Unavailable failure) {
        if (failure.quota()) {
            budget.exhaust();
        }
        LOG.warn("YouTube could not be read: {}", failure.getMessage());
    }

    private static ApiException unavailable(String detail) {
        return new ApiException(ChannelErrorCode.CHANNEL_UNAVAILABLE, detail);
    }

    private static ApiException invalid(String parameter, String detail) {
        return new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER, detail,
                List.of(new ApiFieldError(parameter, "INVALID_VALUE", "Invalid value.")));
    }

    /**
     * Answers of one kind that are read again once older than {@code lifetime}: the reader who finds one that old still
     * gets it at once, and the new one replaces it when it arrives. Past {@code stale} an answer is dropped. A refresh
     * that fails keeps the old answer and counts against the quota like any other call. Each answer read is stored as
     * well, and one that is not in memory is looked for there before YouTube is asked.
     *
     * <p>The memory holds answers still on their way too, so nobody waits for YouTube inside it: a virtual thread that
     * does so keeps its processor, and a list of fifty channels was then read two or four at a time.
     */
    private final class Lasting<V> {
        private final String name;
        private final Class<V> type;
        private final Duration lifetime;
        private final Duration stale;
        private final Function<String, Optional<V>> read;
        private final AsyncLoadingCache<String, Optional<V>> memory;

        Lasting(String name, Class<V> type, Duration lifetime, Duration stale,
                Function<String, Optional<V>> read) {
            this.name = name;
            this.type = type;
            this.lifetime = lifetime;
            this.stale = stale.compareTo(lifetime) > 0 ? stale : lifetime;
            this.read = read;
            this.memory = memory();
        }

        Optional<V> get(String key) {
            var known = memory.getIfPresent(key);
            if (known == null) {
                var restored = restored(key);
                if (restored.isPresent()) {
                    return restored;
                }
            } else if (known.isDone() && !known.isCompletedExceptionally()) {
                return known.join();
            }
            return asked(name, key, () -> arrived(memory.get(key, this::readAndStore)));
        }

        /** The stored answer, put in memory; one past its lifetime is read again behind it. */
        private Optional<V> restored(String key) {
            if (!lifetime.isPositive()) {
                return Optional.empty();
            }
            var last = stored.last(storedName(key), type).filter(one -> age(one.readAt()).compareTo(stale) < 0);
            if (last.isEmpty()) {
                return Optional.empty();
            }

            var answer = Optional.of(last.get().answer());
            memory.asMap().putIfAbsent(key, CompletableFuture.completedFuture(answer));
            if (age(last.get().readAt()).compareTo(lifetime) > 0) {
                memory.synchronous().refresh(key);
            }
            return answer;
        }

        private AsyncLoadingCache<String, Optional<V>> memory() {
            var builder = Caffeine.newBuilder().maximumSize(2_000).executor(READS);
            if (!lifetime.isPositive()) {
                return builder.expireAfterWrite(lifetime).buildAsync(this::readAndStore);
            }
            return builder.refreshAfterWrite(lifetime).expireAfterWrite(stale).buildAsync(key -> {
                try {
                    return readAndStore(key);
                } catch (Unavailable failure) {
                    noted(failure);
                    throw failure;
                }
            });
        }

        private Optional<V> readAndStore(String key) {
            var answer = read.apply(key);
            answer.ifPresent(found -> stored.keep(storedName(key), found, Instant.now()));
            return answer;
        }

        private String storedName(String key) {
            return name + "/" + key;
        }

        private static Duration age(Instant readAt) {
            return Duration.between(readAt, Instant.now());
        }

        /** Waits for an answer on its way; what failed on another thread fails here as it did there. */
        private static <T> T arrived(CompletableFuture<T> answer) {
            try {
                return answer.join();
            } catch (CompletionException failure) {
                if (failure.getCause() instanceof RuntimeException cause) {
                    throw cause;
                }
                throw failure;
            }
        }
    }

    /** A page's channel link to read for a list. */
    private record Wanted(
            UUID pageId,
            String url,
            ChannelAddress address
    ) {
    }

    /** The newest uploads of a channel, with the title its feed gives when the Data API gave none. */
    record Newest(
            @Nullable String title,
            List<Video> videos
    ) {
        Newest {
            videos = List.copyOf(videos);
        }
    }
}
