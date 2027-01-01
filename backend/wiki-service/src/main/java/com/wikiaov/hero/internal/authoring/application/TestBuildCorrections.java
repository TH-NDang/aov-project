package com.wikiaov.hero.internal.authoring.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.domain.HeroContent.Cause;
import com.wikiaov.hero.internal.domain.HeroContentMerge;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.sections.persistence.HeroSections;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchDataReviews;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Keeps a hero's version of a test build up to date with the version in play (ADR-101). The build's version is a whole
 * copy of the hero with the build's values, and readers get it on the day the build comes out. Without this, a skin,
 * a translation or a hotfix published for the version in play while the build is tested would be gone from that day.
 */
@Component
public class TestBuildCorrections {
    private final HeroStore store;
    private final HeroSections sections;
    private final HeroValidation validation;
    private final PublishedCopies copies;
    private final GameplayContexts contexts;
    private final PatchDataReviews dataReviews;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public TestBuildCorrections(HeroStore store, HeroSections sections, HeroValidation validation,
            PublishedCopies copies, GameplayContexts contexts, PatchDataReviews dataReviews, CurrentActor actors,
            AuditLog audit, Clock clock) {
        this.store = store;
        this.sections = sections;
        this.validation = validation;
        this.copies = copies;
        this.contexts = contexts;
        this.dataReviews = dataReviews;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    /**
     * Publishes what a new version in play changed for every test build the hero has a version of. A build's own values
     * stay. A version of an older patch is not passed on, because the one in play does not have it either.
     */
    public void carry(HeroRevisionView corrected) {
        if (corrected.sourceRevisionId() == null) {
            return;
        }
        var source = store.revision(corrected.heroId(), corrected.sourceRevisionId());
        Set<HeroSection> changed = EnumSet.noneOf(HeroSection.class);
        for (var section : HeroSection.values()) {
            if (!Objects.equals(source.sections().get(section), corrected.sections().get(section))) {
                changed.add(section);
            }
        }
        if (changed.isEmpty()) {
            return;
        }

        long place = GameplayContexts.rulesetOrdinal(contexts, corrected.effectiveFromPatchVariantId());
        Map<Boolean, List<HeroRevisionView>> later = store.revisions(corrected.heroId()).stream()
                .filter(revision -> revision.state() == RevisionState.PUBLISHED
                        && revision.rulesetId().equals(corrected.rulesetId())
                        && GameplayContexts.rulesetOrdinal(contexts, revision.effectiveFromPatchVariantId()) > place)
                .collect(Collectors.partitioningBy(
                        revision -> contexts.isTestBuildNotOut(revision.effectiveFromPatchVariantId())));
        if (!later.get(false).isEmpty()) {
            return;
        }
        later.get(true).stream().collect(Collectors.groupingBy(HeroRevisionView::effectiveFromPatchVariantId))
                .values().stream()
                .map(versions -> versions.stream()
                        .max(Comparator.comparingLong(HeroRevisionView::publicationSequence)).orElseThrow())
                .sorted(Comparator.comparingLong(HeroRevisionView::publicationSequence))
                .forEach(own -> bringUpToDate(own, source, corrected, changed));
    }

    private void bringUpToDate(HeroRevisionView own, HeroRevisionView source, HeroRevisionView corrected,
            Set<HeroSection> changed) {
        Map<HeroSection, UUID> replaced = new EnumMap<>(HeroSection.class);
        for (var section : changed) {
            UUID from = source.sections().get(section);
            UUID mine = own.sections().get(section);
            UUID to = corrected.sections().get(section);
            if (Objects.equals(from, mine)) {
                replaced.put(section, to);
            } else if (from != null && mine != null && to != null) {
                var current = sections.content(section, mine);
                var merged = HeroContentMerge.merge(sections.content(section, from), current,
                        sections.content(section, to));
                if (!merged.equals(current)) {
                    validation.validate(section, merged);
                    UUID id = sections.create(own.heroId(), section, merged, actors.require(), clock.instant());
                    sections.publish(section, id, own.heroId());
                    replaced.put(section, id);
                }
            }
        }
        if (replaced.isEmpty()) {
            return;
        }

        var published = copies.publish(own, replaced, corrected.cause());
        if (corrected.cause() == Cause.GAME_PATCH) {
            dataReviews.markDirty(published.effectiveFromPatchVariantId());
        }
        audit.record(new AuditEntry(actors.require(), "HERO_TEST_BUILD_UPDATED", CatalogAggregates.HERO,
                own.heroId(), published.id(), null, 1L, null,
                Map.of("sourceRevisionId", own.id(), "correctedRevisionId", corrected.id(), "sections",
                        replaced.keySet().stream().map(HeroSection::name).toList())));
    }
}
