package com.wikiaov.gamemode.internal.slug.persistence;

import com.wikiaov.gamemode.internal.slug.persistence.entity.GameModeSlug;
import com.wikiaov.platform.RevisionState;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** The public slugs of game modes, and the mode data that decides which modes have slugs and what they are. */
public interface GameModeSlugRepository extends JpaRepository<GameModeSlug, UUID> {
    List<GameModeSlug> findByOwnerIdOrderByCreatedAtAscIdAsc(UUID ownerId);

    List<GameModeSlug> findByOwnerIdIn(Collection<UUID> ownerIds);

    /** Whether any owner holds {@code slug} in any locale, current or retired. */
    boolean existsBySlug(String slug);

    /**
     * Stores a new current slug unless the locale already has that slug or the mode already has a current slug there.
     * A native insert, because {@code ON CONFLICT DO NOTHING} lets a fill running at the same time on another
     * instance win without aborting this transaction.
     *
     * @return 1 when the row was stored, 0 when it was left out
     */
    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            INSERT INTO gamemode.game_mode_slug (id, owner_id, locale, slug, created_at, created_by_issuer,
                created_by_subject)
            VALUES (:id, :ownerId, :locale, :slug, :createdAt, :issuer, :subject)
            ON CONFLICT DO NOTHING
            """)
    int insertIfFree(UUID id, UUID ownerId, String locale, String slug, Instant createdAt, String issuer,
            String subject);

    /** The modes with a revision in {@code state}; {@code PUBLISHED} gives the modes readers can open. */
    @Query("select distinct r.modeId from GameModeRevision r where r.state = :state")
    List<UUID> modesWith(RevisionState state);

    @Query("select distinct r.modeId from GameModeRevision r where r.state = :state and r.modeId in :modeIds")
    List<UUID> modesWith(RevisionState state, Collection<UUID> modeIds);

    interface Identifier {
        UUID getModeId();

        String getIdentifier();
    }

    @Query("select m.id as modeId, m.code as identifier from GameMode m")
    List<Identifier> codes();
}
