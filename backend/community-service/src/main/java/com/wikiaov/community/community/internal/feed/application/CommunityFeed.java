package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.Profile;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePage;
import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePages;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveNow;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.OfficialChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.OfficialChannels;
import com.wikiaov.community.community.internal.feed.domain.ChannelRegion;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.PublicFilter;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.application.PageBroadcasts;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.platform.PageSlice;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the feed shows between and beside its posts (ADR-073): the videos of the official channels and of people, the
 * pages that published lately, what the channels broadcast now and what the official channels of each region put out.
 * Everything is read from what this service already keeps, so no answer waits for YouTube.
 */
public class CommunityFeed {
    /** How long a page's last post or upload counts as new. */
    static final Duration NEW = Duration.ofDays(1);
    static final int MAX_PAGES = 48;
    /** Broadcasts that pages announced by hand, joined to those found on the channels. */
    static final int MAX_ANNOUNCED = 24;
    private static final Pattern YOUTUBE_ID = Pattern
            .compile("(?:[?&]v=|youtu\\.be/|/live/|/embed/|/shorts/)([\\w-]{11})(?![\\w-])");

    private final VideoLibrary library;
    private final VideoChannelRepository officialChannels;
    private final CreatorUploads creators;
    private final OfficialUploads regional;
    private final LiveBroadcasts broadcasts;
    private final PageBroadcasts announced;
    private final PageProfiles profiles;
    private final CommunityPostRepository posts;
    private final Clock clock;

    CommunityFeed(VideoLibrary library, VideoChannelRepository officialChannels, CreatorUploads creators,
            OfficialUploads regional, LiveBroadcasts broadcasts, PageBroadcasts announced, PageProfiles profiles,
            CommunityPostRepository posts, Clock clock) {
        this.library = library;
        this.officialChannels = officialChannels;
        this.creators = creators;
        this.regional = regional;
        this.broadcasts = broadcasts;
        this.announced = announced;
        this.profiles = profiles;
        this.posts = posts;
        this.clock = clock;
    }

    /**
     * Videos newest first. Without {@code about} a channel's long videos stand a day apart; with it, every video whose
     * title names the hero is kept. Titles are read for heroes only, so no other subject has videos. {@code official}
     * keeps the official channels alone, or those of creators and players when false.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedVideo> videos(@Nullable VideoForm form, @Nullable String about, @Nullable Boolean official,
            int page, int size) {
        var subject = PageChecks.about(about);
        var merged = VideoOrder.merged(Boolean.FALSE.equals(official) ? List.of() : fromLibrary(form, subject),
                Boolean.TRUE.equals(official) ? List.of() : fromCreators(form, subject));
        return slice(subject != null || form == VideoForm.SHORT ? merged : VideoOrder.spaced(merged), page, size);
    }

    /**
     * One long video of each person's channel that still publishes, those that published last first. {@code kind} keeps
     * the players or the creators, {@code region} the channels of one region, as in {@link #officialVideos}.
     */
    public FeedVideos picks(PageContent.@Nullable Kind kind, @Nullable String region, int size) {
        var found = uploads(VideoForm.VIDEO).stream()
                .filter(video -> kind == null || video.channel().pageKind() == kind)
                .filter(video -> ChannelRegion.matches(region, video.channel().region())).toList();

        return new FeedVideos(
                VideoOrder.picks(VideoOrder.merged(found, List.of()), clock.instant()).stream().limit(size).toList());
    }

    /** One video by its YouTube id, where the feed or the library has it. */
    @Transactional(readOnly = true)
    public Optional<FeedVideo> find(String youtubeId) {
        return held().filter(video -> youtubeId.equals(video.id())).findFirst()
                .or(() -> library.find(youtubeId).map(video -> view(video, officialPages())));
    }

    /** Every channel of the site that published lately, official or a person's, by its YouTube id. */
    @Transactional(readOnly = true)
    public Map<String, FeedChannel> channels() {
        var channels = officialPages();
        // The book of channels finds a page by the address it names, also where the library knows none.
        regional.channels().stream().map(OfficialChannel::channel).forEach(channel -> channels.merge(channel.id(),
                channel, (held, listed) -> held.pageId() == null ? listed : held));
        creators.videos().stream().map(FeedVideo::channel)
                .forEach(channel -> channels.putIfAbsent(channel.id(), channel));
        return channels;
    }

    /**
     * Those of {@code youtubeIds} that are on now, or that the channels published lately, as they stand; the library's
     * videos are not among them.
     */
    @Transactional(readOnly = true)
    public Map<String, FeedVideo> held(Collection<String> youtubeIds) {
        return youtubeIds.isEmpty()
                ? Map.of()
                : held().filter(video -> youtubeIds.contains(video.id()))
                        .collect(Collectors.toMap(FeedVideo::id, Function.identity(), (first, later) -> first));
    }

    private Stream<FeedVideo> held() {
        var broadcast = live();
        return Stream
                .of(broadcast.live().stream().map(video -> watched(video, Broadcast.LIVE)),
                        broadcast.upcoming().stream().map(video -> watched(video, Broadcast.UPCOMING)),
                        creators.videos().stream(), regional.videos().stream(), broadcast.ended().stream())
                .flatMap(Function.identity());
    }

    /**
     * The videos of the official channels of every region, newest first: the Vietnamese ones from the library, the
     * others as they are kept. {@code region} is a two-letter code, or {@code GLOBAL} for the channels of no single
     * region; {@code channel} is one channel's YouTube id.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedVideo> officialVideos(@Nullable VideoForm form, @Nullable String region,
            @Nullable String channel, int page, int size) {
        var found = everyOfficial(form).stream()
                .filter(video -> ChannelRegion.matches(region, video.channel().region()))
                .filter(video -> channel == null || channel.equals(video.channel().id())).toList();

        return slice(found, page, size);
    }

    /**
     * The official channels that still publish, the most subscribed first, each with its newest long video; the
     * library's alone until they were read once.
     */
    @Transactional(readOnly = true)
    public OfficialChannels officialChannels() {
        var kept = regional.channels();
        var rows = kept.isEmpty()
                ? officialPages().values().stream().map(channel -> new OfficialChannel(channel, null, null, null))
                        .sorted(Comparator.comparing(row -> row.channel().name())).toList()
                : kept;

        var newest = everyOfficial(VideoForm.VIDEO).stream()
                .collect(Collectors.toMap(video -> video.channel().id(), Function.identity(), (first, later) -> first));
        return new OfficialChannels(rows.stream().map(row -> new OfficialChannel(row.channel(), row.subscribers(),
                row.latestAt(), newest.get(row.channel().id()))).toList());
    }

    /**
     * What the site's channels broadcast now, are about to and just finished, with the broadcasts pages announced by
     * hand. One of those that a channel's own list has too is shown once, as the channel has it.
     */
    @Transactional(readOnly = true)
    public LiveNow live() {
        var read = broadcasts.now();
        var live = new ArrayList<>(read.live());
        var known = live.stream().map(LiveVideo::id).collect(Collectors.toSet());
        for (var page : announced.active(0, MAX_ANNOUNCED).items()) {
            var one = announcedBy(page);
            if (one.id() == null || known.add(one.id())) {
                live.add(one);
            }
        }

        return new LiveNow(live, read.upcoming().stream().filter(video -> !known.contains(video.id())).toList(),
                read.ended(), read.checkedAt());
    }

    /**
     * Has what grew old read again, so that the first reader after a quiet while finds the feed as the channels have
     * it. Nothing waits: the readings go on behind.
     */
    public void refresh() {
        broadcasts.now();
        creators.videos();
        regional.channels();
    }

    /** What to watch after a long video. */
    @Transactional(readOnly = true)
    public FeedVideos next(FeedVideo watched, int size) {
        var candidates = VideoOrder.merged(watched.channel().official()
                ? sameRegion(watched.channel().region())
                : official(VideoForm.VIDEO), uploads(VideoForm.VIDEO));
        for (var key : watched.subjects()) {
            var subject = PostSubject.parse(key);
            candidates = VideoOrder.merged(candidates, VideoOrder.merged(fromLibrary(VideoForm.VIDEO, subject),
                    fromCreators(VideoForm.VIDEO, subject)));
        }

        return new FeedVideos(VideoOrder.next(watched, candidates, clock.instant(), size));
    }

    /**
     * The pages that posted, uploaded or went live lately: the official ones with something new first, then by their
     * latest. A channel without a page on the site is left out, as there is nowhere to go to. Which of them a reader
     * sees first is the reader's matter: their region and what they have seen are not known here.
     */
    @Transactional(readOnly = true)
    public ActivePages pages() {
        var latest = new HashMap<UUID, Instant>();
        posts.latestOfPages(PageRequest.of(0, MAX_PAGES))
                .forEach(row -> latest.put(row.getPageId(), row.getLatestAt()));
        var avatars = new HashMap<UUID, String>();
        var official = officialPageIds();
        regional.channels().stream().map(row -> row.channel().pageId()).filter(Objects::nonNull).forEach(official::add);
        var on = live().live().stream().map(video -> watched(video, Broadcast.LIVE));
        Stream.concat(on, VideoOrder.merged(everyOfficial(null), uploads(null)).stream())
                .filter(video -> video.channel().pageId() != null).forEach(video -> {
                    var channel = video.channel();
                    latest.merge(channel.pageId(), video.publishedAt(), CommunityFeed::later);
                    if (channel.avatarUrl() != null) {
                        avatars.putIfAbsent(channel.pageId(), channel.avatarUrl());
                    }
                });

        var fresh = clock.instant().minus(NEW);
        var order = latest.keySet().stream()
                .sorted(Comparator.comparing((UUID id) -> !(official.contains(id) && latest.get(id).isAfter(fresh)))
                        .thenComparing(latest::get, Comparator.reverseOrder()).thenComparing(Function.identity()))
                .limit(MAX_PAGES).toList();
        var cards = profiles.cards(order);

        return new ActivePages(order.stream().map(cards::get).filter(Objects::nonNull)
                .map(card -> new ActivePage(card.id(), card.code(), card.kind(), card.name(),
                        card.avatarUrl() == null || card.avatarUrl().isBlank()
                                ? avatars.get(card.id())
                                : card.avatarUrl(),
                        official.contains(card.id()), ChannelRegion.of(card.country()), latest.get(card.id())))
                .toList());
    }

    /** A hero as posts and videos write it as their subject. */
    static String hero(UUID id) {
        return new PostSubject(PostSubject.Kind.HERO, id).key();
    }

    /** The official channels' newest videos, or every one that names the subject. */
    private List<FeedVideo> fromLibrary(@Nullable VideoForm form, @Nullable PostSubject subject) {
        if (subject == null) {
            return official(form);
        }
        if (subject.kind() != PostSubject.Kind.HERO) {
            return List.of();
        }
        var pages = officialPages();
        return library.shown(PublicFilter.ofHero(form, subject.id()), 0, VideoLibrary.NEWEST)
                .items()
                .stream().map(video -> view(video, pages)).toList();
    }

    /** The official channels' videos of every region; null keeps both forms. */
    private List<FeedVideo> everyOfficial(@Nullable VideoForm form) {
        return VideoOrder.merged(official(form),
                regional.videos().stream().filter(video -> form == null || video.form() == form).toList());
    }

    /** The official long videos of one region, which go on from one of them. */
    private List<FeedVideo> sameRegion(@Nullable String region) {
        return everyOfficial(VideoForm.VIDEO).stream()
                .filter(video -> Objects.equals(video.channel().region(), region)).toList();
    }

    /** A broadcast as the watch page plays it. */
    private FeedVideo watched(LiveVideo video, Broadcast broadcast) {
        return new FeedVideo(video.id(), VideoForm.VIDEO, video.title(),
                video.startsAt() == null ? clock.instant() : video.startsAt(), null, video.viewers(), broadcast,
                List.of(), video.channel());
    }

    /** A broadcast its page's managers announced, on YouTube or elsewhere. */
    private static LiveVideo announcedBy(Profile page) {
        var live = page.live();
        var video = YOUTUBE_ID.matcher(live.url());
        return new LiveVideo(video.find() ? video.group(1) : null, live.title(), live.startedAt(), null,
                new FeedChannel(page.id().toString(), page.content().name(), page.content().avatarUrl(), live.url(),
                        page.kind() == PageContent.Kind.ORGANIZATION, page.id(), page.code(), page.kind(),
                        ChannelRegion.of(page.content().country())));
    }

    private static PageSlice<FeedVideo> slice(List<FeedVideo> videos, int page, int size) {
        int from = Math.min(videos.size(), Math.multiplyExact(page, size));
        return new PageSlice<>(videos.subList(from, Math.min(videos.size(), from + size)), page, size, videos.size());
    }

    /** The uploads of creators and players, or those that name the subject. */
    private List<FeedVideo> fromCreators(@Nullable VideoForm form, @Nullable PostSubject subject) {
        return uploads(form).stream().filter(video -> subject == null || video.subjects().contains(subject.key()))
                .toList();
    }

    /** The uploads of creators and players; null keeps both forms. */
    private List<FeedVideo> uploads(@Nullable VideoForm form) {
        return creators.videos().stream().filter(video -> form == null || video.form() == form).toList();
    }

    /** The library's newest videos; null keeps both forms. */
    private List<FeedVideo> official(@Nullable VideoForm form) {
        if (form == null) {
            return VideoOrder.merged(official(VideoForm.VIDEO), official(VideoForm.SHORT));
        }
        var pages = officialPages();
        return library.newest(form).stream().map(video -> view(video, pages)).toList();
    }

    private Set<UUID> officialPageIds() {
        return officialChannels.findAllByOrderByDisplayOrderAscTitleAsc().stream().map(VideoChannelRecord::getPageId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
    }

    /** The page of each official channel that has a published one, by the channel's YouTube id. */
    private Map<String, FeedChannel> officialPages() {
        var rows = officialChannels.findAllByOrderByDisplayOrderAscTitleAsc();
        var cards = profiles.cards(rows.stream().map(VideoChannelRecord::getPageId).filter(Objects::nonNull).toList());

        var pages = new HashMap<String, FeedChannel>();
        for (var row : rows) {
            var card = row.getPageId() == null ? null : cards.get(row.getPageId());
            var avatar = card == null ? row.getAvatarUrl() : ChannelBook.picture(card, row.getAvatarUrl());
            pages.put(row.getChannelId(), new FeedChannel(row.getChannelId(),
                    card == null ? row.getTitle() : card.name(), avatar,
                    "https://www.youtube.com/channel/" + row.getChannelId(), true, card == null ? null : card.id(),
                    card == null ? null : card.code(), card == null ? null : card.kind(),
                    card == null ? null : ChannelRegion.of(card.country())));
        }
        return pages;
    }

    private static FeedVideo view(LibraryVideo video, Map<String, FeedChannel> pages) {
        var channel = pages.get(video.channel().id());
        return new FeedVideo(video.id(), video.form(), video.title(), video.publishedAt(), video.durationSeconds(),
                video.viewCount(), null, video.heroIds().stream().map(CommunityFeed::hero).toList(),
                channel != null
                        ? channel
                        : new FeedChannel(video.channel().id(), video.channel().title(), video.channel().avatarUrl(),
                                video.channel().url(), true, null, null, null, null));
    }

    private static Instant later(Instant one, Instant other) {
        return one.isAfter(other) ? one : other;
    }
}
