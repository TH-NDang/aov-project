package com.wikiaov.community.community.internal.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.community.internal.domain.NotificationKind;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.domain.Reaction;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public final class PageViews {
    private PageViews() {
    }

    /**
     * {@code historyTeams} names the team behind each team page the history relates to, by that page: a team has its place
     * on the site from its tournaments, also while nobody published its page. Only a page read alone carries it.
     */
    public record Profile(
            UUID id,
            Long version,
            String code,
            PageContent.Kind kind,
            UUID entityId,
            PageContent content,
            boolean published,
            boolean represented,
            long followers,
            Instant updatedAt,
            Live live,
            @JsonInclude(JsonInclude.Include.NON_NULL) LocalDate lastActiveOn,
            @JsonInclude(JsonInclude.Include.NON_NULL) Boolean related,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) Map<UUID, UUID> historyTeams
    ) {
        public Profile(UUID id, Long version, String code, PageContent.Kind kind, UUID entityId, PageContent content,
                boolean published, boolean represented, long followers, Instant updatedAt, Live live) {
            this(id, version, code, kind, entityId, content, published, represented, followers, updatedAt, live, null,
                    null, Map.of());
        }

        /** The same page with what explains its place in a list ordered by activity; only admin lists fill these. */
        public Profile ranked(LocalDate activeOn, Boolean relatedToContext) {
            return new Profile(id, version, code, kind, entityId, content, published, represented, followers, updatedAt,
                    live, activeOn, relatedToContext, historyTeams);
        }

        public Profile withHistoryTeams(Map<UUID, UUID> teams) {
            return new Profile(id, version, code, kind, entityId, content, published, represented, followers, updatedAt,
                    live, lastActiveOn, related, teams);
        }
    }

    /** A running broadcast; absent when the page is not live or the last one is older than the live window. */
    public record Live(
            String url,
            String title,
            Instant startedAt
    ) {
    }

    public record Claim(
            UUID id,
            long version,
            UUID pageId,
            String pageName,
            String name,
            String evidence,
            String status,
            String resolution,
            Instant createdAt
    ) {
    }

    public record TeamAffiliation(
            UUID teamPageId,
            String teamCode,
            String teamName,
            String teamAvatarUrl,
            PageContent.Member member
    ) {
    }

    public record Member(
            UUID id,
            String name,
            String role,
            boolean self
    ) {
    }

    /** Whether an unused owner handover code is still valid; the code itself is shown only when issued. */
    public record Handover(
            boolean pending,
            Instant expiresAt
    ) {
    }

    /**
     * A post. {@code pageId} is the page it speaks for, null for a member's own post. {@code authorId} opens the
     * writer's member page: null when the post speaks for the page or the writer
     * hides their page, and {@code authorRegion} the country that page shows. {@code likes} counts every reaction, {@code reactions} counts them by kind, and
     * {@code reaction} is the reader's own, null for anonymous lists. {@code authorProfileKey} names the writer's profile
     * card in wiki-service (ADR-042), null exactly when {@code authorId} is. {@code subjects} are what the post is about
     * besides its page, in its order, each written {@code kind:id} as a reference names it (ADR-058). {@code views} counts
     * how often it was read (ADR-093).
     */
    public record Post(
            UUID id,
            long version,
            @Nullable UUID pageId,
            String authorName,
            boolean asPage,
            String body,
            String status,
            Instant createdAt,
            boolean own,
            long likes,
            boolean liked,
            long comments,
            String kind,
            String title,
            String videoUrl,
            List<String> imageUrls,
            boolean pinned,
            @Nullable UUID authorId,
            @Nullable Reaction reaction,
            Map<Reaction, Long> reactions,
            @Nullable String authorRegion,
            @Nullable UUID authorProfileKey,
            List<String> subjects,
            long views
    ) {
    }

    /** How often a post was read, after one more reading. */
    public record PostViews(
            long views
    ) {
    }

    /**
     * A post on Admin's desk. {@code amount} is what the list is ranked by, its views or likes within the period, and null
     * in a list that ranks by neither; {@code post} counts those of all time.
     */
    public record DeskPost(
            Post post,
            @Nullable PageCard page,
            @Nullable Long amount
    ) {
    }

    /**
     * The views and likes within the last days, today included, and within as many days just before them.
     * {@code viewsSince} is the first day the site counted views, null while it has not: what lies before it is unknown,
     * not zero. {@code days} names every day of the period, the oldest first.
     */
    public record PostFigures(
            long views,
            long viewsBefore,
            long likes,
            long likesBefore,
            @Nullable LocalDate viewsSince,
            List<FigureDay> days
    ) {
    }

    public record FigureDay(
            LocalDate day,
            long views,
            long likes
    ) {
    }

    /**
     * Whose posts had the most views or likes: a page, or a member with {@code page} null, whose {@code memberId} opens
     * their member page unless they hide it. {@code posts} counts their posts that had any within the period.
     */
    public record TopWriter(
            String name,
            @Nullable PageCard page,
            @Nullable UUID memberId,
            long posts,
            long amount
    ) {
    }

    /** How many posts each shelf of Admin's post desk holds: every post, those that name no subject, hidden ones. */
    public record PostCounts(
            long all,
            long untagged,
            long hidden
    ) {
    }

    /**
     * The published page a feed post belongs to; the avatar follows the representative's presentation. {@code country}
     * is the region the page names, as written; a player's card carries the team they play for now.
     */
    public record PageCard(
            UUID id,
            String code,
            PageContent.Kind kind,
            String name,
            String avatarUrl,
            boolean represented,
            @Nullable TeamBadge team,
            @Nullable String country
    ) {
    }

    /** A team as a player's posts show it: its name and logo beside the player's. */
    public record TeamBadge(
            UUID id,
            String code,
            String name,
            @Nullable String logoUrl
    ) {
    }

    /** A feed item: the post and the page it speaks for, which a member's own post has none of. */
    public record FeedPost(
            Post post,
            @Nullable PageCard page
    ) {
    }

    public record UnreadCount(
            long unread
    ) {
    }

    /** A reader's reaction after giving or taking it back, with the new counts. */
    public record Liking(
            boolean liked,
            long likes,
            @Nullable Reaction reaction,
            Map<Reaction, Long> reactions
    ) {
    }

    /**
     * A comment of a post. {@code parentId} is the comment it answers (one level deep), null for one on the post
     * itself; {@code liked} is always false in the anonymous list. {@code authorId} opens the writer's member page,
     * as on {@link Post}, and {@code authorProfileKey} names their profile card.
     */
    public record Comment(
            UUID id,
            UUID postId,
            String authorName,
            boolean asPage,
            String body,
            Instant createdAt,
            boolean own,
            @Nullable UUID parentId,
            long likes,
            boolean liked,
            @Nullable UUID authorId,
            @Nullable Reaction reaction,
            Map<Reaction, Long> reactions,
            @Nullable String authorRegion,
            @Nullable UUID authorProfileKey
    ) {
    }

    /**
     * A member page: the name the account wrote under last, when it first wrote as itself, how many of its posts and
     * comments are on show, how many reactions they got, how many members and pages it follows and how many members
     * follow it. {@code followed} says whether the reader follows the member, null when nobody is signed in.
     * {@code collections} counts the collections everybody sees (ADR-107).
     * {@code profileKey} names the account's profile card in wiki-service, with its introduction, avatar and cover
     * (ADR-042).
     */
    public record PublicMember(
            UUID id,
            String name,
            @Nullable String region,
            UUID profileKey,
            Instant activeSince,
            long posts,
            long comments,
            long likesReceived,
            long following,
            long followers,
            @Nullable Boolean followed,
            long collections
    ) {
    }

    /**
     * A member in a list of follows: who they are, the key of their profile card, and for a signed-in reader whether they
     * follow them.
     */
    public record MemberCard(
            UUID id,
            String name,
            @Nullable String region,
            UUID profileKey,
            @Nullable Boolean followed
    ) {
    }

    /**
     * Follows of a competition, team, player or person that has no page: whether the reader follows it (null when
     * nobody is signed in) and how many accounts do.
     */
    public record FollowState(
            @Nullable Boolean following,
            long followers
    ) {
    }

    /**
     * One of the reader's follows without a page: its {@code kind} as its address names it (competitions, teams,
     * players, people), its name and picture, null once it is no longer on show, and the code of a person's published
     * page.
     */
    public record FollowedEntity(
            String kind,
            UUID id,
            @Nullable String name,
            @Nullable String imageUrl,
            @Nullable String code,
            Instant followedAt
    ) {
    }

    /** The answer to following or unfollowing a member. */
    public record Following(
            boolean following,
            long followers
    ) {
    }

    /** A comment a member wrote, with the post it is under. */
    public record MemberComment(
            Comment comment,
            PostBrief post
    ) {
    }

    /** A post as a line about it: its words, who wrote it, and the page it speaks for if any. */
    public record PostBrief(
            UUID id,
            @Nullable String title,
            String body,
            String authorName,
            @Nullable UUID pageId,
            @Nullable String pageName
    ) {
    }

    /** The reader's own member page; {@code id} is null until they write as themselves or choose to hide it. */
    public record MemberSettings(
            @Nullable UUID id,
            boolean hidden,
            @Nullable String region
    ) {
    }

    /**
     * An inbox line. The reader's app words {@code kind} with {@code parameters}; a line sent before kinds existed has
     * no kind and carries its stored {@code message} instead.
     */
    public record Notification(
            UUID id,
            UUID pageId,
            @Nullable NotificationKind kind,
            Map<String, String> parameters,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String message,
            Instant createdAt,
            boolean read
    ) {
    }

    /**
     * A report waiting for review; {@code pageId} and {@code pageName} are null for one on a member's own post or
     * collection. {@code authorName} wrote what is reported, null when the report is about the page itself.
     */
    public record Report(
            UUID id,
            @Nullable UUID pageId,
            @Nullable String pageName,
            @Nullable UUID postId,
            @Nullable UUID commentId,
            @Nullable UUID collectionId,
            @Nullable String authorName,
            String reason,
            String reportedContent,
            Instant createdAt
    ) {
    }
}
