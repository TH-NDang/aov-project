package com.wikiaov.community.community.internal.feed.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePage;
import com.wikiaov.community.community.internal.feed.application.FeedViews.ActivePages;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.feed.application.FeedViews.Topic;
import com.wikiaov.community.community.internal.feed.application.FeedViews.Topics;
import com.wikiaov.community.community.internal.library.application.LibraryCommands.PublicFilter;
import com.wikiaov.community.community.internal.library.application.LibraryViews.LibraryVideo;
import com.wikiaov.community.community.internal.library.application.VideoLibrary;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.platform.PageSlice;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the feed shows between and beside its posts (ADR-073): the videos of the official channels and of creators, the
 * pages that published lately, and the heroes several voices talk about. Everything is read from what this service
 * already keeps, so no answer waits for YouTube.
 */
public class CommunityFeed {
    /** How long a page's last post or upload counts as new. */
    static final Duration NEW = Duration.ofDays(1);
    static final Duration TALK = Duration.ofDays(7);
    static final int VOICES = 3;
    static final int MAX_TOPICS = 8;
    static final int MAX_PAGES = 24;
    private static final String KEY = "feed";
    private static final Duration KEPT = Duration.ofMinutes(2);

    private final VideoLibrary library;
    private final VideoChannelRepository officialChannels;
    private final CreatorUploads creators;
    private final PageProfiles profiles;
    private final CommunityPostRepository posts;
    private final Clock clock;
    private final Cache<String, Topics> topics;

    CommunityFeed(VideoLibrary library, VideoChannelRepository officialChannels, CreatorUploads creators,
            PageProfiles profiles, CommunityPostRepository posts, Clock clock) {
        this.library = library;
        this.officialChannels = officialChannels;
        this.creators = creators;
        this.profiles = profiles;
        this.posts = posts;
        this.clock = clock;
        this.topics = Caffeine.newBuilder().expireAfterWrite(KEPT).build();
    }

    /**
     * Videos newest first. Without {@code about} a channel's long videos stand a day apart; with it, every video whose
     * title names the hero is kept. Titles are read for heroes only, so no other subject has videos. {@code official}
     * keeps the official channels alone, or the creators alone when false.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedVideo> videos(@Nullable VideoForm form, @Nullable String about, @Nullable Boolean official,
            int page, int size) {
        var subject = PageChecks.about(about);
        var merged = VideoOrder.merged(Boolean.FALSE.equals(official) ? List.of() : fromLibrary(form, subject),
                Boolean.TRUE.equals(official) ? List.of() : fromCreators(form, subject));
        var found = subject != null || form == VideoForm.SHORT ? merged : VideoOrder.spaced(merged);

        int from = Math.min(found.size(), Math.multiplyExact(page, size));
        return new PageSlice<>(found.subList(from, Math.min(found.size(), from + size)), page, size, found.size());
    }

    /** One video of the feed by its YouTube id; {@code LIBRARY_VIDEO_NOT_FOUND} when neither side has it. */
    @Transactional(readOnly = true)
    public FeedVideo one(String youtubeId) {
        return creators.videos().stream().filter(video -> video.id().equals(youtubeId)).findFirst()
                .orElseGet(() -> view(library.one(youtubeId), officialPages()));
    }

    /** What to watch after a long video. */
    @Transactional(readOnly = true)
    public FeedVideos next(String youtubeId, int size) {
        var watched = one(youtubeId);

        var candidates = VideoOrder.merged(official(VideoForm.VIDEO), uploads(VideoForm.VIDEO));
        for (var key : watched.subjects()) {
            var subject = PostSubject.parse(key);
            candidates = VideoOrder.merged(candidates, VideoOrder.merged(fromLibrary(VideoForm.VIDEO, subject),
                    fromCreators(VideoForm.VIDEO, subject)));
        }

        return new FeedVideos(VideoOrder.next(watched, candidates, clock.instant(), size));
    }

    /**
     * The pages that posted or uploaded lately: the official ones with something new first, then by their latest. A
     * channel without a page on the site is left out, as there is nowhere to go to.
     */
    @Transactional(readOnly = true)
    public ActivePages pages() {
        var latest = new HashMap<UUID, Instant>();
        posts.latestOfPages(PageRequest.of(0, MAX_PAGES))
                .forEach(row -> latest.put(row.getPageId(), row.getLatestAt()));
        var avatars = new HashMap<UUID, String>();
        for (var video : VideoOrder.merged(official(null), uploads(null))) {
            var channel = video.channel();
            if (channel.pageId() == null) {
                continue;
            }
            latest.merge(channel.pageId(), video.publishedAt(), CommunityFeed::later);
            if (channel.avatarUrl() != null) {
                avatars.putIfAbsent(channel.pageId(), channel.avatarUrl());
            }
        }

        var official = officialPageIds();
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
                        official.contains(card.id()), latest.get(card.id())))
                .toList());
    }

    /** The heroes at least {@value #VOICES} channels, pages or members named within a week, the most talked about first. */
    @Transactional(readOnly = true)
    public Topics topics() {
        return topics.get(KEY, ignored -> {
            var since = clock.instant().minus(TALK);
            var talks = new HashMap<String, Talk>();
            for (var video : VideoOrder.merged(official(null), uploads(null))) {
                if (video.publishedAt().isBefore(since)) {
                    continue;
                }
                video.subjects().forEach(subject -> {
                    var talk = talks.computeIfAbsent(subject, ignoredKey -> new Talk());
                    talk.voices.add(voice(video.channel()));
                    talk.videos++;
                });
            }
            for (var row : posts.subjectsNamedSince(PostSubject.Kind.HERO, since)) {
                var talk = talks.computeIfAbsent(hero(row.getEntityId()), ignoredKey -> new Talk());
                talk.voices.add(row.getPageId() == null ? row.getActor() : row.getPageId().toString());
                talk.posts++;
            }

            return new Topics(talks.entrySet().stream().filter(entry -> entry.getValue().voices.size() >= VOICES)
                    .map(entry -> new Topic(entry.getKey(), entry.getValue().voices.size(), entry.getValue().videos,
                            entry.getValue().posts))
                    .sorted(Comparator.comparingInt(Topic::voices).thenComparingInt(topic -> topic.videos()
                            + topic.posts()).reversed().thenComparing(Topic::subject))
                    .limit(MAX_TOPICS).toList());
        });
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
        return library.shown(new PublicFilter(form, null, subject.id(), null, null, null), 0, VideoLibrary.NEWEST)
                .items()
                .stream().map(video -> view(video, pages)).toList();
    }

    /** The creators' uploads, or those that name the subject. */
    private List<FeedVideo> fromCreators(@Nullable VideoForm form, @Nullable PostSubject subject) {
        return uploads(form).stream().filter(video -> subject == null || video.subjects().contains(subject.key()))
                .toList();
    }

    /** The creators' uploads; null keeps both forms. */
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
            var avatar = card == null || card.avatarUrl() == null || card.avatarUrl().isBlank()
                    ? row.getAvatarUrl()
                    : card.avatarUrl();
            pages.put(row.getChannelId(), new FeedChannel(row.getChannelId(),
                    card == null ? row.getTitle() : card.name(), avatar,
                    "https://www.youtube.com/channel/" + row.getChannelId(), true, card == null ? null : card.id(),
                    card == null ? null : card.code()));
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
                                video.channel().url(), true, null, null));
    }

    private static String voice(FeedChannel channel) {
        return channel.pageId() == null ? channel.id() : channel.pageId().toString();
    }

    private static Instant later(Instant one, Instant other) {
        return one.isAfter(other) ? one : other;
    }

    private static final class Talk {
        private final Set<String> voices = new HashSet<>();
        private int videos;
        private int posts;
    }
}
