package com.wikiaov.hero.internal.skins.persistence;

import com.wikiaov.hero.internal.authoring.persistence.entity.HeroRevision;
import com.wikiaov.hero.internal.badges.domain.SkinBadgeGroupKind;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** Narrow bulk projections for published skin browsing; no draft data or unrelated hero sections are read. */
public interface PublicSkinCatalogRepository extends Repository<HeroRevision, UUID> {
    @Query("""
            select r.heroId as heroId,h.code as heroCode,r.profileRevisionId as profileId,
                r.skinsRevisionId as skinsId,r.mediaBindingRevisionId as bindingsId,
                r.effectiveFromPatchVariantId as variantId,r.publicationSequence as publicationSequence
            from HeroRevision r join HeroIdentity h on h.id=r.heroId
            where r.rulesetId=:rulesetId and r.state=com.wikiaov.platform.RevisionState.PUBLISHED and r.publishedAt<=:at
            order by h.code,r.publicationSequence desc
            """)
    List<Candidate> candidates(UUID rulesetId, Instant at);

    @Query("""
            select t.profileRevisionId as profileId,t.locale as locale,t.name as name
            from ProfileTranslationRow t where t.profileRevisionId in :ids
            """)
    List<ProfileText> profileTexts(Collection<UUID> ids);

    @Query("""
            select s.skinSetRevisionId as skinsId,s.skinKey as skinKey,s.displayOrder as displayOrder,
                s.rarityCode as rarityCode,s.portraitAssetId as portraitId,
                s.headAssetId as headId,s.artAssetId as artId
            from SkinSnapshotRow s where s.skinSetRevisionId in :ids
            order by s.skinSetRevisionId,s.displayOrder,s.skinKey
            """)
    List<Skin> skins(Collection<UUID> ids);

    @Query("""
            select t.skinSetRevisionId as skinsId,t.skinKey as skinKey,t.locale as locale,t.name as name,
                t.translatedFrom as translatedFrom
            from SkinTranslationRow t where t.skinSetRevisionId in :ids
            """)
    List<SkinText> skinTexts(Collection<UUID> ids);

    @Query("""
            select b.mediaBindingRevisionId as bindingsId,b.assetId as assetId
            from MediaBindingRow b where b.mediaBindingRevisionId in :ids and b.mediaRole='HEAD'
            """)
    List<Head> heads(Collection<UUID> ids);

    @Query("""
            select b.code as code,g.code as groupCode,t.locale as locale,t.displayName as name,
                t.iconAssetId as iconId
            from SkinBadge b join SkinBadgeTranslation t on t.badgeId=b.id
                left join SkinBadgeGroup g on g.id=b.groupId
            where b.code in :codes
            """)
    List<BadgeText> badgeTexts(Collection<String> codes);

    /** The groups of the badges in use, each with every name it has; a group without a name still comes once. */
    @Query("""
            select g.code as code,g.kind as kind,t.locale as locale,t.displayName as name
            from SkinBadgeGroup g left join SkinBadgeGroupTranslation t on t.groupId=g.id
            where g.code in :codes
            """)
    List<GroupText> groupTexts(Collection<String> codes);

    interface Candidate {
        UUID getHeroId();

        String getHeroCode();

        UUID getProfileId();

        UUID getSkinsId();

        UUID getBindingsId();

        UUID getVariantId();

        Long getPublicationSequence();
    }

    interface ProfileText {
        UUID getProfileId();

        String getLocale();

        String getName();
    }

    interface Skin {
        UUID getSkinsId();

        String getSkinKey();

        int getDisplayOrder();

        String getRarityCode();

        UUID getPortraitId();

        UUID getHeadId();

        UUID getArtId();
    }

    interface SkinText {
        UUID getSkinsId();

        String getSkinKey();

        String getLocale();

        String getName();

        /** The game's name the Wiki translated this one from; null for a name the game gives itself. */
        @Nullable
        String getTranslatedFrom();
    }

    interface Head {
        UUID getBindingsId();

        UUID getAssetId();
    }

    interface BadgeText {
        String getCode();

        /** The group the badge is filed under, or null while it has none. */
        String getGroupCode();

        String getLocale();

        String getName();

        UUID getIconId();
    }

    interface GroupText {
        String getCode();

        SkinBadgeGroupKind getKind();

        /** Null for a group that has no name in any language. */
        String getLocale();

        String getName();
    }
}
