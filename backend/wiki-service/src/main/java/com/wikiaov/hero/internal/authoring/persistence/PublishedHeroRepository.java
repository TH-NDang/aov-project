package com.wikiaov.hero.internal.authoring.persistence;

import com.wikiaov.hero.internal.authoring.persistence.entity.HeroRevision;
import com.wikiaov.patch.PublishedRevision;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** What is published of every hero, for lists that read all heroes at once. */
public interface PublishedHeroRepository extends Repository<HeroRevision, UUID> {
    /** One published revision of a hero, with the sections it is made of. */
    interface Published extends PublishedRevision {
        UUID getProfileRevisionId();

        UUID getSkillsRevisionId();

        UUID getSkinsRevisionId();
    }

    @Query("""
            select r.heroId as ownerId, h.code as code, r.id as revisionId, r.rulesetId as rulesetId,
            r.effectiveFromPatchVariantId as effectiveFromPatchVariantId,
            r.publicationSequence as publicationSequence, r.publishedAt as publishedAt,
            r.profileRevisionId as profileRevisionId, r.skillsRevisionId as skillsRevisionId,
            r.skinsRevisionId as skinsRevisionId
            from HeroRevision r, HeroIdentity h
            where h.id = r.heroId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<Published> published();
}
