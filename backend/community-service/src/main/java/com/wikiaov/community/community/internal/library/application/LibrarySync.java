package com.wikiaov.community.community.internal.library.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import com.wikiaov.community.community.internal.library.application.LibraryViews.SyncReport;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.ChannelScope;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.PlayerView;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRecord;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRepository;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Reads the library's channels into it (ADR-047). Each run looks at a channel's free feed for new uploads, reads a few
 * pages of its long-video and Shorts lists where the last run stopped until the back catalogue is in, and reads the
 * views of recent uploads again. YouTube is never called inside a database transaction, and one run at a time reads.
 */
public class LibrarySync {
    /** The most a playlist or video call of the Data API answers at once. */
    static final int PAGE_SIZE = 50;
    /** How long a stream that is on, or announced, is not asked about again. */
    static final Duration WAIT_FOR_STREAM = Duration.ofHours(3);
    /** How often a channel's name and picture are read again. */
    static final Duration CHANNEL_FACTS = Duration.ofDays(1);
    /** The longest premiere, in seconds: a longer streamed video is the recording of a broadcast. */
    static final int PREMIERE_LONGEST = 30 * 60;
    /** How long an upload that is no player's view is not asked about again; the channel may still add the tag. */
    static final Duration OTHERS_KEPT = Duration.ofDays(1);
    private static final int MAX_ERROR = 500;
    private static final Logger LOG = LoggerFactory.getLogger(LibrarySync.class);

    private final VideoChannelRepository channels;
    private final LibraryVideoRepository videos;
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final HeroNames heroNames;
    private final LibrarySettings settings;
    private final TransactionTemplate transactions;
    private final LibraryCache cache;
    private final Clock clock;
    private final ReentrantLock running = new ReentrantLock();
    /** Uploads looked at that a channel read for its player's-view videos alone does not add (ADR-111). */
    private final Cache<String, Boolean> others = Caffeine.newBuilder().expireAfterWrite(OTHERS_KEPT)
            .maximumSize(5_000).build();
    private final Cache<String, Boolean> streams = Caffeine.newBuilder().expireAfterWrite(WAIT_FOR_STREAM)
            .maximumSize(1_000).build();

    LibrarySync(VideoChannelRepository channels, LibraryVideoRepository videos, YouTubeSource source,
            YouTubeBudget budget, HeroNames heroNames, LibrarySettings settings, TransactionTemplate transactions,
            LibraryCache cache, Clock clock) {
        this.channels = channels;
        this.videos = videos;
        this.source = source;
        this.budget = budget;
        this.heroNames = heroNames;
        this.settings = settings;
        this.transactions = transactions;
        this.cache = cache;
        this.clock = clock;
    }

    /** Reads every channel that is on; empty when another run is still reading or the Data API is off. */
    public List<SyncReport> runAll() {
        if (!source.dataApi() || !running.tryLock()) {
            return List.of();
        }
        try {
            var reports = new ArrayList<SyncReport>();
            for (var channel : channels.findAllByOrderByDisplayOrderAscTitleAsc()) {
                if (channel.isEnabled()) {
                    reports.add(read(channel.getId()));
                }
            }
            refreshRecent();
            return reports;
        } finally {
            running.unlock();
        }
    }

    /** Reads one channel now, whether or not it is on; waits for a run in progress to end. */
    public SyncReport runOne(UUID channelId) {
        if (!source.dataApi()) {
            throw new Unavailable("The YouTube Data API is off.", false, null);
        }
        running.lock();
        try {
            return read(channelId);
        } finally {
            running.unlock();
        }
    }

    private SyncReport read(UUID channelId) {
        var channel = channels.findById(channelId).orElseThrow();
        var names = heroNames.heroes();
        if (names.isEmpty()) {
            return finish(channel, new Run(channel, TitleReading.of(List.of())),
                    "The Wiki's heroes could not be read; videos are read on the next run.");
        }

        var run = new Run(channel, TitleReading.of(names.get()));
        String error = null;
        try {
            channelFacts(run);
            newest(run);
            backCatalogue(run, VideoForm.VIDEO);
            backCatalogue(run, VideoForm.SHORT);
        } catch (Spent spent) {
            error = "Today's share of the YouTube Data API is spent.";
        } catch (Unavailable failure) {
            if (failure.quota()) {
                budget.exhaust();
            }
            error = failure.getMessage();
            LOG.warn("Channel {} of the video library could not be read: {}", channel.getChannelId(), error);
        }
        return finish(channel, run, error);
    }

    /** The channel's name, handle and picture, once a day. */
    private void channelFacts(Run run) {
        var checked = run.channel.getFactsCheckedAt();
        if (checked != null && checked.isAfter(clock.instant().minus(CHANNEL_FACTS))) {
            return;
        }
        spend();
        var facts = source.channel(new ChannelAddress(ChannelAddress.Kind.ID, run.channel.getChannelId()));
        transactions.executeWithoutResult(status -> channels.findById(run.channel.getId()).ifPresent(row -> {
            facts.ifPresent(found -> {
                row.setTitle(found.title().isBlank() ? row.getTitle() : truncate(found.title(), 200));
                row.setHandle(found.handle() == null ? row.getHandle() : truncate(found.handle(), 100));
                row.setAvatarUrl(found.avatarUrl() == null ? row.getAvatarUrl() : found.avatarUrl());
            });
            row.setFactsCheckedAt(clock.instant());
            row.setUpdatedAt(clock.instant());
            channels.save(row);
        }));
    }

    /**
     * New uploads from the feed, which is free and says which are Shorts. When every upload it lists is new, more may
     * have come out since the last run than it shows, so the first page of each list is read as well.
     */
    private void newest(Run run) {
        if (!run.channel.isVideosDone() || !run.channel.isShortsDone()) {
            return;
        }

        List<Upload> listed;
        try {
            listed = source.feed(run.channel.getChannelId()).map(YouTubeSource.Feed::uploads).orElse(List.of());
        } catch (Unavailable failure) {
            LOG.info("Feed of {} could not be read, reading its lists: {}", run.channel.getChannelId(),
                    failure.getMessage());
            listed = null;
        }
        if (listed != null) {
            var fresh = unknown(listed);
            store(run, fresh, upload -> upload.shortForm() ? VideoForm.SHORT : VideoForm.VIDEO);
            if (listed.isEmpty() || fresh.size() < listed.size()) {
                return;
            }
        }

        for (var form : List.of(VideoForm.VIDEO, VideoForm.SHORT)) {
            spend();
            var page = source.playlist(playlist(run.channel, form), null, PAGE_SIZE);
            run.pages++;
            page.ifPresent(found -> store(run, unknown(found.uploads()), upload -> form));
        }
    }

    /** A few pages of one list from where the last run stopped, until its end. */
    private void backCatalogue(Run run, VideoForm form) {
        for (int read = 0; read < settings.pagesPerRun() && !done(run.channel, form); read++) {
            spend();
            var page = source.playlist(playlist(run.channel, form), token(run.channel, form), PAGE_SIZE);
            run.pages++;
            if (page.isPresent()) {
                var uploads = page.get().uploads();
                if (form == VideoForm.SHORT) {
                    reshape(uploads);
                }
                store(run, unknown(uploads), upload -> form);
            }
            var next = page.map(YouTubeSource.UploadPage::nextPageToken).orElse(null);
            progress(run, form, next);
        }
    }

    /** Adds uploads the library does not have yet, with what the Data API says about them. */
    private void store(Run run, List<Upload> uploads, Function<Upload, VideoForm> shape) {
        for (int from = 0; from < uploads.size(); from += PAGE_SIZE) {
            var part = uploads.subList(from, Math.min(uploads.size(), from + PAGE_SIZE));
            spend();
            Map<String, VideoFacts> facts = source.videos(part.stream().map(Upload::id).toList()).stream()
                    .collect(Collectors.toMap(VideoFacts::id, Function.identity(), (first, second) -> first));

            var now = clock.instant();
            var rows = new LinkedHashMap<String, LibraryVideoRecord>();
            for (var upload : part) {
                var fact = facts.get(upload.id());
                if (fact == null || rows.containsKey(upload.id())) {
                    continue;
                }
                if (fact.broadcast() != null) {
                    // On now or announced: its recording is read once the broadcast has ended.
                    streams.put(upload.id(), true);
                    continue;
                }
                if (run.channel.getScope() == ChannelScope.PLAYER_VIEW && !playerView(upload, fact)) {
                    others.put(upload.id(), true);
                    continue;
                }
                rows.put(upload.id(),
                        record(run, upload, fact, live(fact) ? VideoForm.LIVE : shape.apply(upload), now));
            }
            if (rows.isEmpty()) {
                continue;
            }

            Integer added = transactions.execute(status -> {
                var known = new HashSet<>(videos.knownIds(rows.keySet()));
                var fresh = rows.values().stream().filter(row -> !known.contains(row.getYoutubeId())).toList();
                videos.saveAll(fresh);
                return fresh.size();
            });
            run.added += added == null ? 0 : added;
        }
    }

    private static boolean playerView(Upload upload, VideoFacts fact) {
        return PlayerView.is(fact.title().isBlank() ? upload.title() : fact.title(), fact.description());
    }

    private LibraryVideoRecord record(Run run, Upload upload, VideoFacts fact, VideoForm form, Instant now) {
        var title = truncate(fact.title().isBlank() ? upload.title() : fact.title(), 500);
        var row = new LibraryVideoRecord(UUID.randomUUID());
        row.setChannelId(run.channel.getId());
        row.setYoutubeId(upload.id());
        row.setForm(form);
        row.setTitle(title);
        row.setPublishedAt(fact.publishedAt().equals(Instant.EPOCH) ? upload.publishedAt() : fact.publishedAt());
        row.setDurationSeconds(fact.durationSeconds());
        row.setViewCount(fact.viewCount() != null ? fact.viewCount() : upload.viewCount());
        HeroTags.keep(row, fact.description());
        row.setCategory(TitleReading.category(title, row.isPlayerView()));
        HeroTags.read(row, run.reading);
        row.setStatus(form == VideoForm.LIVE
                ? LibraryStatus.HIDDEN
                : run.channel.isAutoPublish() ? LibraryStatus.PUBLISHED : LibraryStatus.DRAFT);
        row.setFactsCheckedAt(now);
        row.setCreatedAt(now);
        row.setUpdatedAt(now);
        return row;
    }

    /**
     * Whether a video is the recording of a live broadcast. A premiere is streamed too, but it is a finished video and
     * short; a broadcast of these channels runs for hours.
     */
    static boolean live(VideoFacts fact) {
        return fact.streamed() && (fact.durationSeconds() == null || fact.durationSeconds() > PREMIERE_LONGEST);
    }

    /** Uploads of the Shorts list that an earlier reading took for long videos, from a feed that did not say. */
    private void reshape(List<Upload> uploads) {
        if (uploads.isEmpty()) {
            return;
        }
        var ids = uploads.stream().map(Upload::id).toList();
        transactions.executeWithoutResult(status -> videos.reshapeAsShorts(ids, clock.instant()));
    }

    private List<Upload> unknown(List<Upload> uploads) {
        if (uploads.isEmpty()) {
            return List.of();
        }
        var known = new HashSet<>(videos.knownIds(uploads.stream().map(Upload::id).toList()));
        return uploads.stream().filter(upload -> !known.contains(upload.id()))
                .filter(upload -> streams.getIfPresent(upload.id()) == null && others.getIfPresent(upload.id()) == null)
                .toList();
    }

    private void progress(Run run, VideoForm form, @Nullable String next) {
        transactions.executeWithoutResult(status -> channels.findById(run.channel.getId()).ifPresent(row -> {
            if (form == VideoForm.SHORT) {
                row.setShortsPageToken(next);
                row.setShortsDone(next == null);
            } else {
                row.setVideosPageToken(next);
                row.setVideosDone(next == null);
            }
            row.setUpdatedAt(clock.instant());
            run.channel = channels.save(row);
        }));
    }

    private SyncReport finish(VideoChannelRecord channel, Run run, @Nullable String error) {
        transactions.executeWithoutResult(status -> channels.findById(channel.getId()).ifPresent(row -> {
            row.setCheckedAt(clock.instant());
            row.setLastError(error == null ? null : truncate(error, MAX_ERROR));
            row.setUpdatedAt(clock.instant());
            channels.save(row);
        }));
        if (run.added > 0) {
            cache.changed();
            LOG.info("Video library read {} new videos of {} in {} pages", run.added, channel.getChannelId(),
                    run.pages);
        }
        return new SyncReport(channel.getChannelId(), run.added, run.pages, error);
    }

    /**
     * Views of recent uploads, and whether YouTube still lists them, read again after a while. A title or a
     * description the channel changed is read again too, unless an editor chose the category or heroes: the channel often
     * adds the list of games a while after the video.
     */
    private void refreshRecent() {
        var now = clock.instant();
        var stale = videos.findTop50ByGoneAtIsNullAndPublishedAtAfterAndFactsCheckedAtBeforeOrderByFactsCheckedAtAsc(
                now.minus(Duration.ofDays(settings.recentDays())), now.minus(settings.factsEvery()));
        if (stale.isEmpty() || !budget.spend(settings.keepFreeUnits())) {
            return;
        }

        Map<String, VideoFacts> facts;
        try {
            facts = source.videos(stale.stream().map(LibraryVideoRecord::getYoutubeId).toList()).stream()
                    .collect(Collectors.toMap(VideoFacts::id, Function.identity(), (first, second) -> first));
        } catch (Unavailable failure) {
            if (failure.quota()) {
                budget.exhaust();
            }
            LOG.warn("Views of recent library videos could not be read: {}", failure.getMessage());
            return;
        }
        var reading = heroNames.heroes().map(TitleReading::of);

        transactions.executeWithoutResult(status -> {
            for (var row : videos.findAllById(stale.stream().map(LibraryVideoRecord::getId).toList())) {
                var fact = facts.get(row.getYoutubeId());
                if (fact == null) {
                    row.setGoneAt(now);
                } else {
                    row.setViewCount(fact.viewCount());
                    if (fact.durationSeconds() != null) {
                        row.setDurationSeconds(fact.durationSeconds());
                    }
                    reword(row, fact, reading);
                }
                row.setFactsCheckedAt(now);
                row.setUpdatedAt(now);
            }
        });
        cache.changed();
    }

    /** Takes over the title, and what the description says of the heroes, as the channel has them now. */
    private static void reword(LibraryVideoRecord row, VideoFacts fact, Optional<TitleReading> reading) {
        var title = truncate(fact.title(), 500);
        boolean retitled = !title.isBlank() && !title.equals(row.getTitle());
        if (retitled) {
            row.setTitle(title);
        }

        boolean reworded = HeroTags.keep(row, fact.description()) || retitled;
        if (reworded && !row.isCategoryByEditor()) {
            row.setCategory(TitleReading.category(row.getTitle(), row.isPlayerView()));
        }
        if (reworded) {
            reading.ifPresent(names -> HeroTags.read(row, names));
        }
    }

    private void spend() {
        if (!budget.spend(settings.keepFreeUnits())) {
            throw new Spent();
        }
    }

    /** The channel's list of long videos ({@code UULF…}) or of Shorts ({@code UUSH…}). */
    static String playlist(VideoChannelRecord channel, VideoForm form) {
        return (form == VideoForm.SHORT ? UploadForm.SHORT : UploadForm.VIDEO).listOf(channel.getChannelId());
    }

    private static boolean done(VideoChannelRecord channel, VideoForm form) {
        return form == VideoForm.SHORT ? channel.isShortsDone() : channel.isVideosDone();
    }

    private static @Nullable String token(VideoChannelRecord channel, VideoForm form) {
        return form == VideoForm.SHORT ? channel.getShortsPageToken() : channel.getVideosPageToken();
    }

    private static String truncate(String text, int length) {
        var stripped = text.strip();
        return stripped.length() <= length ? stripped : stripped.substring(0, length);
    }

    /** One channel's reading: where it got and what it added. */
    private static final class Run {
        VideoChannelRecord channel;
        final TitleReading reading;
        int added;
        int pages;

        Run(VideoChannelRecord channel, TitleReading reading) {
            this.channel = channel;
            this.reading = reading;
        }
    }

    /** Today's share of the Data API for the library is spent; the run stops where it is. */
    private static final class Spent extends RuntimeException {
        Spent() {
            super(null, null, false, false);
        }
    }
}
