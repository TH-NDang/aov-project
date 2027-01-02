package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.AdminFilter;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.BulkEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.ChannelEdit;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.NewChannel;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.PublicFilter;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.VideoEdit;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.AdminVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.BulkResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.CategoryRow;
import com.wikiaov.community.community.internal.library.application.LibraryViews.ChannelCounts;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryChannel;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.LibraryViews.Overview;
import com.wikiaov.community.community.internal.library.application.LibraryViews.RetagResult;
import com.wikiaov.community.community.internal.library.application.LibraryViews.SyncReport;
import com.wikiaov.community.community.internal.library.application.LibraryViews.VideoVersion;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.ChannelScope;
import com.wikiaov.community.community.internal.library.domain.LibraryCategory;
import com.wikiaov.community.community.internal.library.domain.LibraryStatus;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRecord;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRepository;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;

/**
 * The library of videos of official channels (ADR-047): what the Wiki shows, and what editors change. Videos come in
 * through {@link LibrarySync}; nothing here calls YouTube except adding a channel and reading one now.
 */
public class VideoLibrary {
    static final int OVERVIEW_SHORTS = 12;
    static final int OVERVIEW_VIDEOS = 8;
    /** About three months of long videos; older ones are found by hero, channel or category. */
    public static final int NEWEST = 300;
    static final int MAX_HEROES = 10;
    static final int MAX_BULK = 200;
    static final int MAX_QUERY = 100;
    private static final Pattern YOUTUBE_ID = Pattern.compile("[\\w-]{11}");
    private static final Pattern CHANNEL_ID = Pattern.compile("UC[\\w-]{22}");

    private final VideoChannelRepository channels;
    private final LibraryVideoRepository videos;
    private final PageRepository pages;
    private final LibrarySync sync;
    private final HeroNames heroNames;
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final LibraryCache cache;
    private final TitleRereading rereading;
    private final MatchLinking linking;
    private final Clock clock;

    VideoLibrary(VideoChannelRepository channels, LibraryVideoRepository videos, PageRepository pages,
            LibrarySync sync, HeroNames heroNames, YouTubeSource source, YouTubeBudget budget, LibraryCache cache,
            TitleRereading rereading, MatchLinking linking, Clock clock) {
        this.channels = channels;
        this.videos = videos;
        this.pages = pages;
        this.sync = sync;
        this.heroNames = heroNames;
        this.source = source;
        this.budget = budget;
        this.cache = cache;
        this.rereading = rereading;
        this.linking = linking;
        this.clock = clock;
    }

    /** Published long videos and Shorts, newest first. */
    @Transactional(readOnly = true)
    public PageSlice<LibraryVideo> shown(PublicFilter filter, int page, int size) {
        var hero = text(filter.heroId());
        var found = videos.shown(name(filter.form()), name(filter.category()), hero,
                hero.isEmpty() ? "" : text(filter.holderId()), channelFilter(filter.channel()), query(filter.query()),
                text(filter.playerId()), text(filter.seriesId()),
                filter.locale() == null ? "" : filter.locale(),
                PageRequest.of(page, size));
        var shown = views(found.getContent());
        return new PageSlice<>(shown, page, size, found.getTotalElements());
    }

    /**
     * The {@value #NEWEST} newest published videos of one form, for the feed of Stream (ADR-073), without those of
     * channels the library reads in part: the feed reads the newest uploads of these itself.
     */
    @Transactional(readOnly = true)
    public List<LibraryVideo> newest(VideoForm form) {
        return cache.newest(form, () -> {
            var inPart = channels.findAll().stream().filter(channel -> channel.getScope() != ChannelScope.ALL)
                    .map(VideoChannelRecord::getChannelId).collect(Collectors.toSet());
            return shown(PublicFilter.ofForm(form), 0, NEWEST).items().stream()
                    .filter(video -> !inPart.contains(video.channel().id())).toList();
        });
    }

    /** The channels, the newest Shorts and the newest long videos of every category that has some. */
    @Transactional(readOnly = true)
    public Overview overview() {
        return cache.overview(() -> {
            var named = publicChannels();
            var shorts = shown(PublicFilter.ofForm(VideoForm.SHORT), 0, OVERVIEW_SHORTS).items();
            var totals = videos.shownCategories().stream().collect(Collectors.toMap(
                    LibraryVideoRepository.CategoryCount::getCategory,
                    LibraryVideoRepository.CategoryCount::getTotal));
            var rows = new ArrayList<CategoryRow>();
            for (var category : LibraryCategory.values()) {
                long total = totals.getOrDefault(category.name(), 0L);
                if (total == 0) {
                    continue;
                }
                var newest = shown(
                        new PublicFilter(VideoForm.VIDEO, category, null, null, null, null, null, null, null),
                        0, OVERVIEW_VIDEOS);
                // Videos of several channels about the same player in the same match count once.
                rows.add(new CategoryRow(category, newest.totalElements(), newest.items()));
            }
            return new Overview(List.copyOf(named.values()), videos.shownShorts(), shorts, rows);
        });
    }

    /** One video the Wiki shows, by its YouTube id. */
    @Transactional(readOnly = true)
    public LibraryVideo one(String youtubeId) {
        return find(youtubeId).orElseThrow(VideoLibrary::missingVideo);
    }

    /** The same video, or nothing where the library does not show it. */
    @Transactional(readOnly = true)
    public Optional<LibraryVideo> find(String youtubeId) {
        if (youtubeId == null || !YOUTUBE_ID.matcher(youtubeId).matches()) {
            return Optional.empty();
        }
        return videos.findByYoutubeId(youtubeId)
                .filter(row -> row.getStatus() == LibraryStatus.PUBLISHED && row.getGoneAt() == null)
                .map(row -> views(List.of(row)).getFirst());
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PageSlice<AdminVideo> list(AdminFilter filter, int page, int size) {
        var found = videos.edited(name(filter.status()), name(filter.form()), name(filter.category()),
                text(filter.heroId()), filter.untagged(), channelFilter(filter.channel()), query(filter.query()),
                PageRequest.of(page, size));
        var titles = channelTitles();
        return PageSlice.from(found).map(row -> admin(row, titles));
    }

    /** Changing whether a video is shown also needs {@code tournament:publish}. */
    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    @Transactional
    public AdminVideo update(UUID id, VideoEdit edit) {
        var row = videos.findById(id).orElseThrow(VideoLibrary::missingVideo);
        if (row.getVersion() != edit.expectedVersion()) {
            throw new ApiException(LibraryErrorCode.LIBRARY_CONFLICT, "The video changed. Reload before saving.");
        }
        if (edit.status() != null && edit.status() != row.getStatus()) {
            requirePublisher();
            row.setStatus(edit.status());
        }

        if (edit.automatic()) {
            var reading = reading();
            row.setCategory(TitleReading.category(row.getTitle(), row.isPlayerView()));
            row.setCategoryByEditor(false);
            row.setHeroesByEditor(false);
            HeroTags.read(row, reading);
        }
        if (edit.category() != null) {
            row.setCategory(edit.category());
            row.setCategoryByEditor(true);
        }
        if (edit.heroIds() != null) {
            row.setHeroIds(new ArrayList<>(checkedHeroes(edit.heroIds())));
            row.setHeroesByEditor(true);
        }
        if (edit.automatic()) {
            row.setMatchByEditor(false);
            row.setPlayerMatch(linking.find(row));
        }
        if (Boolean.TRUE.equals(edit.unlinked())) {
            row.setMatchByEditor(true);
            row.setPlayerMatch(null);
        }
        row.setUpdatedAt(clock.instant());

        var saved = videos.saveAndFlush(row);
        cache.changed();
        return admin(saved, channelTitles());
    }

    /** The same status or category for up to {@value #MAX_BULK} videos; a category set here is the editor's. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:write') "
            + "and hasAuthority('tournament:read')")
    @Transactional
    public BulkResult bulk(BulkEdit edit) {
        var ids = edit.ids() == null
                ? List.<UUID>of()
                : edit.ids().stream().filter(Objects::nonNull).distinct()
                        .toList();
        if (ids.isEmpty() || ids.size() > MAX_BULK || edit.status() == null && edit.category() == null) {
            throw invalid("Name 1 to " + MAX_BULK + " videos and a status or a category.");
        }

        int changed = 0;
        var now = clock.instant();
        for (var row : videos.findAllById(ids)) {
            boolean touched = false;
            if (edit.status() != null && edit.status() != row.getStatus()) {
                row.setStatus(edit.status());
                touched = true;
            }
            if (edit.category() != null && (edit.category() != row.getCategory() || !row.isCategoryByEditor())) {
                row.setCategory(edit.category());
                row.setCategoryByEditor(true);
                touched = true;
            }
            if (touched) {
                row.setUpdatedAt(now);
                changed++;
            }
        }
        cache.changed();
        return new BulkResult(changed);
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public List<AdminChannel> channels() {
        var counts = videos.channelCounts();
        return channels.findAllByOrderByDisplayOrderAscTitleAsc().stream().map(row -> admin(row, counts)).toList();
    }

    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    @Transactional
    public AdminChannel updateChannel(UUID id, ChannelEdit edit) {
        var row = channels.findById(id).orElseThrow(VideoLibrary::missingChannel);
        row.setEnabled(edit.enabled());
        row.setAutoPublish(edit.autoPublish());
        row.setUpdatedAt(clock.instant());
        return admin(channels.saveAndFlush(row), videos.channelCounts());
    }

    /**
     * Starts reading another channel, named by any link YouTube gives it. A link by handle costs one Data API unit. The
     * channel's videos come in with the next run.
     */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public AdminChannel addChannel(NewChannel input) {
        var address = Optional.ofNullable(input == null ? null : input.url()).flatMap(ChannelAddress::of)
                .orElseThrow(() -> invalid("The link is not one of a YouTube channel."));
        String channelId;
        String title;
        String handle = null;
        String avatar = null;
        if (address.kind() == ChannelAddress.Kind.ID && !source.dataApi()) {
            channelId = address.value();
            title = address.value();
        } else {
            if (!source.dataApi() || !budget.spend()) {
                throw unavailable("Finding a channel by its handle needs the YouTube Data API, which is off or spent.");
            }
            var facts = youtube(() -> source.channel(address))
                    .orElseThrow(() -> invalid("YouTube has no channel at this link."));
            channelId = facts.id();
            title = facts.title().isBlank() ? facts.id() : facts.title();
            handle = facts.handle();
            avatar = facts.avatarUrl();
        }
        if (!CHANNEL_ID.matcher(channelId).matches()) {
            throw invalid("YouTube answered with a channel id the library cannot read.");
        }

        var row = channels.findByChannelId(channelId).orElse(null);
        if (row == null) {
            var now = clock.instant();
            row = new VideoChannelRecord(UUID.randomUUID());
            row.setChannelId(channelId);
            row.setTitle(title.length() > 200 ? title.substring(0, 200) : title);
            row.setHandle(handle);
            row.setAvatarUrl(avatar);
            row.setLocale("vi-VN");
            row.setEnabled(true);
            row.setAutoPublish(true);
            row.setDisplayOrder(channels.findAllByOrderByDisplayOrderAscTitleAsc().size());
            row.setFactsCheckedAt(now);
            row.setCreatedAt(now);
            row.setUpdatedAt(now);
            row = channels.saveAndFlush(row);
        }
        return admin(row, videos.channelCounts());
    }

    /** Reads a channel now: new uploads and the next pages of its back catalogue. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public SyncReport sync(UUID id) {
        if (!channels.existsById(id)) {
            throw missingChannel();
        }
        try {
            var report = sync.runOne(id);
            linking.run();
            return report;
        } catch (Unavailable failure) {
            throw unavailable(failure.getMessage());
        }
    }

    /** Reads every title again for the category and heroes an editor did not choose, after the Wiki gained heroes. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public RetagResult retag() {
        var result = rereading.run()
                .orElseThrow(() -> unavailable("The Wiki's heroes cannot be read now. Try again in a moment."));
        linking.all();
        return result;
    }

    private TitleReading reading() {
        return TitleReading.of(heroNames.heroes()
                .orElseThrow(() -> unavailable("The Wiki's heroes cannot be read now. Try again in a moment.")));
    }

    private List<UUID> checkedHeroes(List<UUID> heroIds) {
        var ids = new LinkedHashSet<UUID>();
        heroIds.stream().filter(Objects::nonNull).forEach(ids::add);
        if (ids.size() > MAX_HEROES) {
            throw invalid("A video names at most " + MAX_HEROES + " heroes.");
        }
        var known = heroNames.heroes().map(names -> names.stream().map(TitleReading.HeroName::heroId)
                .collect(Collectors.toSet()));
        if (known.isPresent() && !known.get().containsAll(ids)) {
            throw invalid("The Wiki publishes no hero with one of these ids.");
        }
        return List.copyOf(ids);
    }

    /** The channels as the Wiki names them, with the code of their Stream page when it is published. */
    private Map<UUID, LibraryChannel> publicChannels() {
        return cache.channels(() -> {
            var rows = channels.findAllByOrderByDisplayOrderAscTitleAsc();
            var codes = pages.findAllById(rows.stream().map(VideoChannelRecord::getPageId).filter(Objects::nonNull)
                    .toList()).stream().filter(page -> page.getPublishedContent() != null)
                    .collect(Collectors.toMap(PageRecord::getId, PageRecord::getCode));
            var named = new LinkedHashMap<UUID, LibraryChannel>();
            for (var row : rows) {
                named.put(row.getId(), new LibraryChannel(row.getChannelId(), row.getTitle(), row.getHandle(),
                        row.getAvatarUrl(), row.getPageId() == null ? null : codes.get(row.getPageId()),
                        "https://www.youtube.com/channel/" + row.getChannelId(), row.getLocale()));
            }
            return named;
        });
    }

    private Map<UUID, String> channelTitles() {
        return channels.findAll().stream()
                .collect(Collectors.toMap(VideoChannelRecord::getId, VideoChannelRecord::getTitle));
    }

    /** Videos as readers get them, with those of other channels that follow the same player through the same match. */
    private List<LibraryVideo> views(List<LibraryVideoRecord> rows) {
        var named = publicChannels();
        var series = rows.stream().map(VideoLibrary::matchOf).filter(Objects::nonNull).map(UUID::toString)
                .collect(Collectors.toSet());
        var linked = series.isEmpty() ? List.<LibraryVideoRecord>of() : videos.ofMatches(series);
        return rows.stream().map(row -> view(row, named, linked.stream().filter(other -> sameView(row, other))
                .map(other -> version(other, named)).toList())).toList();
    }

    private static @Nullable UUID matchOf(LibraryVideoRecord row) {
        return row.getPlayerMatch() == null || row.getPlayerMatch().match() == null
                ? null
                : row.getPlayerMatch().match().seriesId();
    }

    private static boolean sameView(LibraryVideoRecord row, LibraryVideoRecord other) {
        return matchOf(row) != null && matchOf(row).equals(matchOf(other))
                && row.getPlayerMatch().playerId().equals(other.getPlayerMatch().playerId())
                && !row.getChannelId().equals(other.getChannelId());
    }

    private static LibraryVideo view(LibraryVideoRecord row, Map<UUID, LibraryChannel> named,
            List<VideoVersion> versions) {
        return new LibraryVideo(row.getYoutubeId(), shape(row), row.getCategory(), row.getTitle(),
                row.getPublishedAt(), row.getDurationSeconds(), row.getViewCount(), row.getHeroIds(),
                row.getGames(), channelOf(row, named), row.isPlayerView(), row.getPlayerMatch(), versions);
    }

    private static VideoVersion version(LibraryVideoRecord row, Map<UUID, LibraryChannel> named) {
        return new VideoVersion(row.getYoutubeId(), shape(row), row.getTitle(), row.getPublishedAt(),
                row.getDurationSeconds(), row.getHeroIds(), row.getGames(), channelOf(row, named));
    }

    /** A recording of a broadcast an editor showed is a long video to readers. */
    private static VideoForm shape(LibraryVideoRecord row) {
        return row.getForm() == VideoForm.SHORT ? VideoForm.SHORT : VideoForm.VIDEO;
    }

    private static LibraryChannel channelOf(LibraryVideoRecord row, Map<UUID, LibraryChannel> named) {
        var channel = named.get(row.getChannelId());
        return channel == null ? new LibraryChannel("", "", null, null, null, "", "") : channel;
    }

    private static AdminVideo admin(LibraryVideoRecord row, Map<UUID, String> titles) {
        return new AdminVideo(row.getId(), row.getVersion(), row.getYoutubeId(), row.getForm(), row.getCategory(),
                row.isCategoryByEditor(), row.getHeroIds(), row.isHeroesByEditor(), row.getStatus(), row.getTitle(),
                row.getPublishedAt(), row.getDurationSeconds(), row.getViewCount(), row.getGoneAt(),
                row.getChannelId(), titles.getOrDefault(row.getChannelId(), ""), row.getCreatedAt(),
                row.isPlayerView(), row.getPlayerMatch(), row.isMatchByEditor());
    }

    private static AdminChannel admin(VideoChannelRecord row, List<LibraryVideoRepository.ChannelCount> counts) {
        var mine = new HashMap<String, Long>();
        for (var count : counts) {
            if (!row.getId().equals(count.getChannelId())) {
                continue;
            }
            var key = count.getForm() + ":" + count.getStatus();
            mine.merge(key, count.getTotal(), Long::sum);
        }
        long shownVideos = mine.getOrDefault("VIDEO:PUBLISHED", 0L) + mine.getOrDefault("LIVE:PUBLISHED", 0L);
        long shownShorts = mine.getOrDefault("SHORT:PUBLISHED", 0L);
        long lives = mine.entrySet().stream().filter(entry -> entry.getKey().startsWith("LIVE:"))
                .mapToLong(Map.Entry::getValue).sum();
        long hidden = mine.getOrDefault("VIDEO:HIDDEN", 0L) + mine.getOrDefault("SHORT:HIDDEN", 0L);
        long drafts = mine.getOrDefault("VIDEO:DRAFT", 0L) + mine.getOrDefault("SHORT:DRAFT", 0L);

        return new AdminChannel(row.getId(), row.getVersion(), row.getChannelId(), row.getTitle(), row.getHandle(),
                row.getAvatarUrl(), row.getPageId(), row.getLocale(), row.isEnabled(), row.isAutoPublish(),
                row.getScope(),
                row.isVideosDone(), row.isShortsDone(), row.getCheckedAt(), row.getLastError(),
                new ChannelCounts(shownVideos, shownShorts, lives, hidden, drafts));
    }

    private static void requirePublisher() {
        if (!CommunityActor.require().publisher()) {
            throw new AccessDeniedException("Showing or hiding a video needs tournament:publish.");
        }
    }

    private static <T> T youtube(Supplier<T> call) {
        try {
            return call.get();
        } catch (Unavailable failure) {
            throw unavailable(failure.getMessage());
        }
    }

    private static String name(@Nullable Enum<?> value) {
        return value == null ? "" : value.name();
    }

    private static String text(@Nullable UUID value) {
        return value == null ? "" : value.toString();
    }

    private static String channelFilter(@Nullable String channel) {
        if (channel == null || channel.isBlank()) {
            return "";
        }
        if (!CHANNEL_ID.matcher(channel.strip()).matches()) {
            throw invalid("The channel is not a YouTube channel id.");
        }
        return channel.strip();
    }

    private static String query(@Nullable String query) {
        if (query == null || query.isBlank()) {
            return "";
        }
        var stripped = query.strip();
        if (stripped.length() > MAX_QUERY) {
            throw invalid("The search is longer than " + MAX_QUERY + " characters.");
        }
        return Arrays.stream(stripped.split("\\s+")).collect(Collectors.joining(" "));
    }

    public static ApiException missingVideo() {
        return new ApiException(LibraryErrorCode.LIBRARY_VIDEO_NOT_FOUND, "The library shows no such video.");
    }

    private static ApiException missingChannel() {
        return new ApiException(LibraryErrorCode.LIBRARY_CHANNEL_NOT_FOUND, "The library reads no such channel.");
    }

    private static ApiException invalid(String detail) {
        return new ApiException(LibraryErrorCode.LIBRARY_INVALID_EDIT, detail);
    }

    private static ApiException unavailable(String detail) {
        return new ApiException(LibraryErrorCode.LIBRARY_UNAVAILABLE, detail);
    }
}
