package com.wikiaov.hero.internal.authoring.application;

import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroRevision;
import com.wikiaov.hero.internal.domain.HeroContent.Cause;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Publishes a version made of another published one with some sections replaced. It needs no draft, so a draft someone
 * has open for the hero stays as it is. The caller holds the hero's lock and records why.
 */
@Component
public class PublishedCopies {
    private final HeroStore store;
    private final CurrentActor actors;
    private final Clock clock;

    public PublishedCopies(HeroStore store, CurrentActor actors, Clock clock) {
        this.store = store;
        this.actors = actors;
        this.clock = clock;
    }

    /**
     * Publishes the copy at the patch of its source.
     *
     * @param replaced the sections that differ from the source, published already
     */
    public HeroRevisionView publish(HeroRevisionView source, Map<HeroSection, UUID> replaced, Cause cause) {
        var actor = actors.require();
        var now = clock.instant();
        Map<HeroSection, UUID> bound = new EnumMap<>(source.sections());
        bound.putAll(replaced);
        var existing = store.revisions(source.heroId()).stream()
                .filter(revision -> revision.rulesetId().equals(source.rulesetId())).toList();
        var entity = new HeroRevision();
        entity.setId(UUID.randomUUID());
        entity.setHeroId(source.heroId());
        entity.setRulesetId(source.rulesetId());
        entity.setRevisionNo(existing.stream().mapToLong(HeroRevisionView::revisionNo).max().orElse(0) + 1);
        entity.setState(RevisionState.PUBLISHED);
        entity.setVersion(1);
        entity.setPublicationSequence(existing.stream().filter(revision -> revision.publicationSequence() != null)
                .mapToLong(HeroRevisionView::publicationSequence).max().orElse(0) + 1);
        entity.setPublishedAt(now);
        entity.setCause(cause);
        entity.setSourceRevisionId(source.id());
        entity.setEffectiveFromPatchVariantId(source.effectiveFromPatchVariantId());
        entity.setProfileRevisionId(bound.get(HeroSection.PROFILE));
        entity.setOverviewRatingRevisionId(bound.get(HeroSection.OVERVIEW_RATINGS));
        entity.setCombatStatsRevisionId(bound.get(HeroSection.COMBAT_STATS));
        entity.setSkillsRevisionId(bound.get(HeroSection.SKILLS));
        entity.setSkinsRevisionId(bound.get(HeroSection.SKINS));
        entity.setMediaBindingRevisionId(bound.get(HeroSection.MEDIA_BINDINGS));
        entity.setCreatedAt(now);
        entity.setUpdatedAt(now);
        entity.setCreatedByIssuer(actor.issuer());
        entity.setCreatedBySubject(actor.subject());
        entity.setUpdatedByIssuer(actor.issuer());
        entity.setUpdatedBySubject(actor.subject());

        store.insert(entity);

        return store.revision(source.heroId(), entity.getId());
    }
}
