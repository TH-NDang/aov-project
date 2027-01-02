package com.wikiaov.community.community.internal.collections.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MemberCollectionRepository extends JpaRepository<MemberCollection, UUID> {
    /** The collections of an account that everybody sees: public ones with something in them on show. */
    String ON_SHOW = """
            from MemberCollection c where c.actor = :actor and c.status = PUBLIC and exists (
              select 1 from CollectionItem i left join CommunityPost p on p.id = i.postId
              where i.collectionId = c.id and (i.postId is null or p.status = PUBLISHED))
            """;

    @Query(value = "select c " + ON_SHOW + " order by c.updatedAt desc, c.id", countQuery = "select count(c) "
            + ON_SHOW)
    Page<MemberCollection> onShow(String actor, Pageable pageable);

    @Query("select count(c) " + ON_SHOW)
    long countOnShow(String actor);

    Page<MemberCollection> findByActorOrderByUpdatedAtDescIdAsc(String actor, Pageable pageable);

    List<MemberCollection> findByActorOrderByUpdatedAtDescIdAsc(String actor);

    long countByActor(String actor);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from MemberCollection c where c.id = :id")
    Optional<MemberCollection> lock(UUID id);
}
