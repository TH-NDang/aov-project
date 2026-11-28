package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.social.persistence.CommentLikeRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityCommentRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityMember;
import com.wikiaov.community.community.internal.social.persistence.CommunityMemberRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.PostLikeRepository;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Member pages (spec 04): an account gets one the first time it writes as itself, shows it by default, and can hide
 * it. A hidden page answers as missing, and the account's posts and comments carry no author id.
 */
@Service
@Transactional
public class CommunityMembers {
    private static final Set<String> COUNTRIES = Set.of(Locale.getISOCountries());

    private final CommunityMemberRepository members;
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;
    private final PostLikeRepository postLikes;
    private final CommentLikeRepository commentLikes;

    public CommunityMembers(CommunityMemberRepository members, CommunityPostRepository posts,
            CommunityCommentRepository comments, PostLikeRepository postLikes, CommentLikeRepository commentLikes) {
        this.members = members;
        this.posts = posts;
        this.comments = comments;
        this.postLikes = postLikes;
        this.commentLikes = commentLikes;
    }

    /** Records that the account wrote as itself, keeping the name it wrote under. */
    public void enlist(CommunityActor actor) {
        members.enlist(UUID.randomUUID(), actor.key(), actor.name(), Instant.now());
    }

    /** A writer as their posts and comments name them: the member page and the region it shows. */
    public record Author(
            UUID id,
            @Nullable String region
    ) {
    }

    /** The member pages of the given accounts; accounts without a page or with a hidden one are left out. */
    @Transactional(readOnly = true)
    public Map<String, Author> authors(Collection<String> actors) {
        if (actors.isEmpty()) {
            return Map.of();
        }
        return members.findByActorInAndHiddenFalse(actors).stream().collect(Collectors
                .toMap(CommunityMember::getActor, member -> new Author(member.getId(), member.getRegion())));
    }

    @Transactional(readOnly = true)
    public @Nullable Author author(String actor) {
        return authors(List.of(actor)).get(actor);
    }

    /** The account behind a member page that is on show. */
    @Transactional(readOnly = true)
    public CommunityMember shown(UUID id) {
        var member = members.findById(id).orElseThrow(PageAccess::missing);
        if (member.getHidden()) {
            throw PageAccess.missing();
        }
        return member;
    }

    @Transactional(readOnly = true)
    public PublicMember profile(UUID id) {
        var member = shown(id);

        long postCount = posts.writtenBy(member.getActor(), PageRequest.of(0, 1)).getTotalElements();
        long commentCount = comments.countWrittenBy(member.getActor());
        long likesReceived = postLikes.countOnPostsOf(member.getActor())
                + commentLikes.countOnCommentsOf(member.getActor());

        return new PublicMember(member.getId(), member.getName(), member.getRegion(), member.getCreatedAt(), postCount,
                commentCount, likesReceived);
    }

    @Transactional(readOnly = true)
    public MemberSettings own() {
        var actor = CommunityActor.require();
        return members.findByActor(actor.key())
                .map(member -> new MemberSettings(member.getId(), member.getHidden(), member.getRegion()))
                .orElse(new MemberSettings(null, false, null));
    }

    /**
     * Sets whether the reader's member page is hidden and the region it shows (null for none), giving them a page first
     * if they have none yet.
     */
    public MemberSettings change(boolean hidden, @Nullable String region) {
        var actor = CommunityActor.require();
        if (region != null && !COUNTRIES.contains(region)) {
            throw PageChecks.invalid("A region is an ISO 3166 country code such as VN.");
        }

        enlist(actor);
        var member = members.findByActor(actor.key()).orElseThrow(PageAccess::missing);

        member.setHidden(hidden);
        member.setRegion(region);

        return new MemberSettings(member.getId(), hidden, region);
    }
}
