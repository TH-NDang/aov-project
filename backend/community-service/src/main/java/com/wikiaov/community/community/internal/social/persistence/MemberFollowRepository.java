package com.wikiaov.community.community.internal.social.persistence;

import java.util.Collection;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Follows of members. Members who hide their page are left out of every list and count. */
public interface MemberFollowRepository extends JpaRepository<MemberFollow, UUID> {

    /** Adds the follow unless the account already follows the member. Native for ON CONFLICT. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            INSERT INTO community.member_follow (id, member_id, actor, created_at)
            VALUES (:id, :memberId, :actor, now())
            ON CONFLICT (member_id, actor) DO NOTHING
            """, nativeQuery = true)
    int follow(UUID id, UUID memberId, String actor);

    @Modifying(flushAutomatically = true)
    @Query("delete from MemberFollow f where f.memberId = :memberId and f.actor = :actor")
    int unfollow(UUID memberId, String actor);

    boolean existsByMemberIdAndActor(UUID memberId, String actor);

    /** The members following the member, the latest first. */
    @Query(value = """
            select m from CommunityMember m, MemberFollow f
            where f.memberId = :memberId and m.actor = f.actor and m.hidden = false
            order by f.createdAt desc, m.id
            """, countQuery = """
            select count(m) from CommunityMember m, MemberFollow f
            where f.memberId = :memberId and m.actor = f.actor and m.hidden = false
            """)
    Page<CommunityMember> followersOf(UUID memberId, Pageable pageable);

    /** The members the account follows, the latest first. */
    @Query(value = """
            select m from CommunityMember m, MemberFollow f
            where f.actor = :actor and m.id = f.memberId and m.hidden = false
            order by f.createdAt desc, m.id
            """, countQuery = """
            select count(m) from CommunityMember m, MemberFollow f
            where f.actor = :actor and m.id = f.memberId and m.hidden = false
            """)
    Page<CommunityMember> followedBy(String actor, Pageable pageable);

    @Query("select f.memberId from MemberFollow f where f.actor = :actor and f.memberId in :members")
    Set<UUID> followedAmong(String actor, Collection<UUID> members);
}
