package com.wikiaov.hero.internal.translation.persistence;

import com.wikiaov.hero.internal.authoring.persistence.entity.HeroRevision;
import com.wikiaov.hero.internal.profile.persistence.entity.ProfileTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillSnapshotRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTranslationRow;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinSnapshotRow;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinTranslationRow;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** The hero content the translation coverage reads: published revisions and the texts of their sections. */
public interface HeroTranslationCoverageRepository extends Repository<HeroRevision, UUID> {
    /** One published revision of a hero, with the sections it is made of. */
    interface Published {
        UUID getHeroId();

        String getCode();

        UUID getRevisionId();

        long getPublicationSequence();

        Instant getPublishedAt();

        UUID getProfileRevisionId();

        UUID getSkillsRevisionId();

        UUID getSkinsRevisionId();
    }

    @Query("""
            select r.heroId as heroId, h.code as code, r.id as revisionId,
            r.publicationSequence as publicationSequence, r.publishedAt as publishedAt,
            r.profileRevisionId as profileRevisionId, r.skillsRevisionId as skillsRevisionId,
            r.skinsRevisionId as skinsRevisionId
            from HeroRevision r, HeroIdentity h
            where h.id = r.heroId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<Published> published();

    @Query("select t from ProfileTranslationRow t where t.profileRevisionId in :ids")
    List<ProfileTranslationRow> profiles(Collection<UUID> ids);

    @Query("select s from SkillSnapshotRow s where s.skillSetRevisionId in :ids")
    List<SkillSnapshotRow> skills(Collection<UUID> ids);

    @Query("select t from SkillTranslationRow t where t.skillSetRevisionId in :ids")
    List<SkillTranslationRow> skillTexts(Collection<UUID> ids);

    @Query("select s from SkinSnapshotRow s where s.skinSetRevisionId in :ids")
    List<SkinSnapshotRow> skins(Collection<UUID> ids);

    @Query("select t from SkinTranslationRow t where t.skinSetRevisionId in :ids")
    List<SkinTranslationRow> skinTexts(Collection<UUID> ids);
}
