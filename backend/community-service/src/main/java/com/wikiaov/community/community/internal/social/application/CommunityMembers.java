package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.social.persistence.CommunityCommentRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityMember;
import com.wikiaov.community.community.internal.social.persistence.CommunityMemberRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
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
    private final CommunityMemberRepository members;
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;

    public CommunityMembers(CommunityMemberRepository members, CommunityPostRepository posts,
            CommunityCommentRepository comments) {
        this.members = members;
        this.posts = posts;
        this.comments = comments;
    }

    /** Records that the account wrote as itself, keeping the name it wrote under. */
    public void enlist(CommunityActor actor) {
        members.enlist(UUID.randomUUID(), actor.key(), actor.name(), Instant.now());
    }

    /** The member page ids of the given accounts; accounts without a page or with a hidden one are left out. */
    @Transactional(readOnly = true)
    public Map<String, UUID> authors(Collection<String> actors) {
        if (actors.isEmpty()) {
            return Map.of();
        }
        return members.findByActorInAndHiddenFalse(actors).stream()
                .collect(Collectors.toMap(CommunityMember::getActor, CommunityMember::getId));
    }

    @Transactional(readOnly = true)
    public @Nullable UUID author(String actor) {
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

        return new PublicMember(member.getId(), member.getName(), member.getCreatedAt(), postCount, commentCount);
    }

    @Transactional(readOnly = true)
    public MemberSettings own() {
        var actor = CommunityActor.require();
        return members.findByActor(actor.key())
                .map(member -> new MemberSettings(member.getId(), member.getHidden()))
                .orElse(new MemberSettings(null, false));
    }

    /** Hides or shows the reader's member page, giving them one first if they have none yet. */
    public MemberSettings hide(boolean hidden) {
        var actor = CommunityActor.require();
        enlist(actor);

        var member = members.findByActor(actor.key()).orElseThrow();
        member.setHidden(hidden);

        return new MemberSettings(member.getId(), hidden);
    }
}
