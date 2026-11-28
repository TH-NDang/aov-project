package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.Following;
import com.wikiaov.community.community.internal.application.PageViews.MemberCard;
import com.wikiaov.community.community.internal.application.PageViews.Profile;
import com.wikiaov.community.community.internal.domain.MemberProfileKey;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityMember;
import com.wikiaov.community.community.internal.social.persistence.MemberFollowRepository;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Following members (spec 04, member follows): an account follows a member as it follows a page, never itself. A
 * member page lists who follows the member and whom, members and pages, the member follows. Members who hide their
 * page are left out of every list and count.
 */
@Service
@Transactional
public class MemberFollows {
    private final CommunityMembers members;
    private final MemberFollowRepository follows;
    private final PageProfiles profiles;

    public MemberFollows(CommunityMembers members, MemberFollowRepository follows, PageProfiles profiles) {
        this.members = members;
        this.follows = follows;
        this.profiles = profiles;
    }

    /** Follows or stops following a member; the reader becomes a member too, so others see who follows. */
    public Following follow(UUID memberId, boolean following) {
        var actor = CommunityActor.require();
        var member = members.shown(memberId);
        if (member.getActor().equals(actor.key())) {
            throw PageChecks.invalid("Members do not follow themselves.");
        }

        if (following) {
            members.enlist(actor);
            follows.follow(UUID.randomUUID(), memberId, actor.key());
        } else {
            follows.unfollow(memberId, actor.key());
        }

        return new Following(following, members.followerCount(member));
    }

    /** Who follows the member, the latest first; {@code personal} says for each whether the reader follows them. */
    @Transactional(readOnly = true)
    public PageSlice<MemberCard> followers(UUID memberId, int page, int size, boolean personal) {
        var member = members.shown(memberId);
        return cards(follows.followersOf(member.getId(), PageProfiles.paging(page, size)), personal);
    }

    /** The members the member follows, the latest first; {@code personal} as for followers. */
    @Transactional(readOnly = true)
    public PageSlice<MemberCard> followingMembers(UUID memberId, int page, int size, boolean personal) {
        var member = members.shown(memberId);
        return cards(follows.followedBy(member.getActor(), PageProfiles.paging(page, size)), personal);
    }

    /** The pages the member follows, by name. */
    @Transactional(readOnly = true)
    public PageSlice<Profile> followingPages(UUID memberId, int page, int size) {
        var member = members.shown(memberId);
        return profiles.followedBy(member.getActor(), page, size);
    }

    private PageSlice<MemberCard> cards(Page<CommunityMember> rows, boolean personal) {
        var reader = personal ? CommunityActor.require() : null;
        Set<UUID> followed = reader == null || rows.isEmpty()
                ? Set.of()
                : follows.followedAmong(reader.key(), rows.map(CommunityMember::getId).toList());

        return PageSlice.from(rows.map(row -> new MemberCard(row.getId(), row.getName(), row.getRegion(),
                MemberProfileKey.of(row.getActor()), reader == null ? null : followed.contains(row.getId()))));
    }
}
