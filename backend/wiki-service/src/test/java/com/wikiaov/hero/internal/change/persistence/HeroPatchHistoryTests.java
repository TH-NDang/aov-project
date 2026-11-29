package com.wikiaov.hero.internal.change.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.hero.internal.change.persistence.HeroPatchChangeSetRepository.Header;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchAssessment;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangePosition;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeReason;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeSet;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeTranslation;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.OtherChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.RoleChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.SkillChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.StatChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.VisualChangeClassification;
import com.wikiaov.hero.internal.domain.HeroChanges;
import com.wikiaov.hero.internal.domain.HeroChanges.Change;
import com.wikiaov.hero.internal.domain.HeroChanges.ChangeSource;
import com.wikiaov.hero.internal.domain.HeroChanges.Kind;
import com.wikiaov.hero.internal.domain.HeroChanges.MechanicChange;
import com.wikiaov.hero.internal.domain.HeroChanges.OtherChange;
import com.wikiaov.hero.internal.domain.HeroChanges.RoleChange;
import com.wikiaov.hero.internal.domain.HeroChanges.SkillChange;
import com.wikiaov.hero.internal.domain.HeroChanges.StatChange;
import com.wikiaov.hero.internal.domain.HeroChanges.Summary;
import com.wikiaov.hero.internal.domain.HeroChanges.VisualChange;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class HeroPatchHistoryTests {
    private final HeroPatchChangeSetRepository sets = mock(HeroPatchChangeSetRepository.class);
    private final HeroPatchChangeTranslationRepository translations = mock(HeroPatchChangeTranslationRepository.class);
    private final HeroChangeClassificationRepository changes = mock(HeroChangeClassificationRepository.class);
    private final HeroPatchAssessmentRepository assessments = mock(HeroPatchAssessmentRepository.class);
    private final MechanicChangeRepository mechanics = mock(MechanicChangeRepository.class);
    private final MechanicChangePreviousRepository previous = mock(MechanicChangePreviousRepository.class);
    private final HeroPatchChangePositionRepository positions = mock(HeroPatchChangePositionRepository.class);
    private final HeroChangeSetRewriteRepository rewrites = mock(HeroChangeSetRewriteRepository.class);
    private final HeroPatchChangeReasonRepository reasons = mock(HeroPatchChangeReasonRepository.class);
    private final HeroPatchHistory history = new HeroPatchHistory(sets, translations, changes, assessments, mechanics,
            previous, positions, rewrites, reasons);

    @Test
    void batchesHistoryAndKeepsRequestedVietnameseAndAlphabeticalLocaleFallback() {
        UUID variant = UUID.randomUUID();
        var first = header();
        var second = header();
        var third = header();
        var ids = List.of(first.getId(), second.getId(), third.getId());
        var assessment = new HeroPatchAssessment();
        assessment.setChangeSetId(second.getId());
        assessment.setKind(HeroChanges.OverallKind.BUFF);
        var fact = new OtherChangeClassification();
        fact.setChangeSetId(first.getId());
        when(sets.historyForVariant(variant)).thenReturn(List.of(first, second, third));
        when(assessments.findAllById(ids)).thenReturn(List.of(assessment));
        when(changes.findByChangeSetIdIn(ids)).thenReturn(List.of(fact));
        var copies = List.of(
                copy(first.getId(), "vi-VN"), copy(first.getId(), "en-US"), copy(first.getId(), "ja-JP"),
                copy(second.getId(), "de-DE"), copy(second.getId(), "vi-VN"),
                copy(third.getId(), "ja-JP"), copy(third.getId(), "de-DE"));
        when(translations.findByChangeSetIdIn(ids)).thenReturn(copies);
        var written = List.of(reason(first.getId(), "vi-VN"), reason(second.getId(), "en-US"),
                reason(second.getId(), "vi-VN"));
        when(reasons.findByChangeSetIdIn(ids)).thenReturn(written);

        var entries = history.forVariant(variant, "en-US");

        assertThat(entries).extracting(entry -> entry.header().getId()).containsExactlyElementsOf(ids);
        assertThat(entries).extracting(entry -> entry.translation().getLocale())
                .containsExactly("en-US", "vi-VN", "de-DE");
        // A reason falls back on its own: the first hero has only a Vietnamese one, the third has none.
        assertThat(entries).extracting(entry -> entry.reason() == null ? null : entry.reason().getLocale())
                .containsExactly("vi-VN", "en-US", null);
        assertThat(entries.getFirst().changes()).containsExactly(fact);
        assertThat(entries.getFirst().assessment()).isNull();
        assertThat(entries.get(1).assessment()).isSameAs(assessment);
        assertThat(entries.get(1).changes()).isEmpty();
        verify(sets).historyForVariant(variant);
        verify(assessments).findAllById(ids);
        verify(translations).findByChangeSetIdIn(ids);
        verify(changes).findByChangeSetIdIn(ids);
        verify(reasons).findByChangeSetIdIn(ids);
        verifyNoMoreInteractions(sets, assessments, translations, changes, reasons);
    }

    @Test
    void appendsAssignedIdentifiersWithoutMergeAndKeepsAllSubtypeFields() {
        UUID changeSet = UUID.randomUUID();
        UUID variant = UUID.randomUUID();
        UUID target = UUID.randomUUID();
        UUID asset = UUID.randomUUID();
        var actor = new Actor("issuer", "editor", ActorType.HUMAN, "Editor", Set.of());
        var at = Instant.parse("2026-10-20T03:00:00Z");
        var source = new HeroChanges.Record(UUID.randomUUID(), null, null, null,
                target,
                List.of(new Summary("vi-VN", "Summary")), List.of(new OtherChange(Kind.OTHER, "Note")), null);
        history.create(changeSet, variant, source, at, actor);
        history.appendTranslation(changeSet, source.summaryTranslations().getFirst());
        List<Change> facts = List.of(
                new StatChange(Kind.NERF, "HP", new BigDecimal("3500"), new BigDecimal("3400"), "POINT"),
                new SkillChange(Kind.REWORK, "skill-1-1", "description", null, "Updated"),
                new RoleChange(Kind.ADJUSTMENT, Role.WARRIOR, true),
                new VisualChange(Kind.OTHER, MediaRole.HEAD, null, asset),
                new MechanicChange(Kind.FIX, "landing", "Fixed landing"),
                new OtherChange(Kind.OTHER, "Other note"));
        for (int index = 0; index < facts.size(); index++) {
            history.appendChange(changeSet, index, facts.get(index));
        }

        var savedSet = ArgumentCaptor.forClass(HeroPatchChangeSet.class);
        verify(sets).saveAndFlush(savedSet.capture());
        assertThat(savedSet.getValue().getId()).isEqualTo(changeSet);
        assertThat(savedSet.getValue().getCreatedAt()).isEqualTo(at);
        assertThat(savedSet.getValue().getCreatedByIssuer()).isEqualTo("issuer");
        assertThat(savedSet.getValue().getCreatedBySubject()).isEqualTo("editor");
        assertThat(savedSet.getValue().isNew()).isTrue();
        assertThat(savedSet.getValue().getSourceKind()).isEqualTo(ChangeSource.SNAPSHOT);
        var savedCopy = ArgumentCaptor.forClass(HeroPatchChangeTranslation.class);
        verify(translations).save(savedCopy.capture());
        assertThat(savedCopy.getValue().getId()).isEqualTo(new HeroPatchChangeTranslation.Key(changeSet, "vi-VN"));
        assertThat(savedCopy.getValue().isNew()).isTrue();
        var savedFacts = ArgumentCaptor.forClass(HeroChangeClassification.class);
        verify(changes, times(6)).save(savedFacts.capture());
        assertThat(savedFacts.getAllValues()).extracting(HeroChangeClassification::getSortOrder)
                .containsExactly(0, 1, 2, 3, 4, 5);
        assertThat(savedFacts.getAllValues()).allSatisfy(value -> {
            assertThat(value.getId()).isNotNull();
            assertThat(value.getChangeSetId()).isEqualTo(changeSet);
            assertThat(value.isNew()).isTrue();
        });
        assertThat(savedFacts.getAllValues().get(0)).isInstanceOfSatisfying(StatChangeClassification.class, value -> {
            assertThat(value.getOldValue()).isEqualByComparingTo("3500");
            assertThat(value.getNewValue()).isEqualByComparingTo("3400");
            assertThat(value.getStatKey()).isEqualTo("HP");
            assertThat(value.getUnitCode()).isEqualTo("POINT");
        });
        assertThat(savedFacts.getAllValues().get(1)).isInstanceOfSatisfying(SkillChangeClassification.class, value -> {
            assertThat(value.getSkillKey()).isEqualTo("skill-1-1");
            assertThat(value.getFieldKey()).isEqualTo("description");
            assertThat(value.getOldValue()).isNull();
            assertThat(value.getNewValue()).isEqualTo("Updated");
        });
        assertThat(savedFacts.getAllValues().get(2)).isInstanceOfSatisfying(RoleChangeClassification.class, value -> {
            assertThat(value.getRoleCode()).isEqualTo(Role.WARRIOR);
            assertThat(value.isAdded()).isTrue();
        });
        assertThat(savedFacts.getAllValues().get(3)).isInstanceOfSatisfying(VisualChangeClassification.class, value -> {
            assertThat(value.getMediaRole()).isEqualTo(MediaRole.HEAD);
            assertThat(value.getOldAssetId()).isNull();
            assertThat(value.getNewAssetId()).isEqualTo(asset);
        });
        assertThat(savedFacts.getAllValues().get(4)).isInstanceOfSatisfying(MechanicChangeClassification.class,
                value -> {
                    assertThat(value.getMechanicKey()).isEqualTo("landing");
                    assertThat(value.getDescription()).isEqualTo("Fixed landing");
                });
        assertThat(savedFacts.getAllValues().get(5)).isInstanceOfSatisfying(OtherChangeClassification.class,
                value -> assertThat(value.getDescription()).isEqualTo("Other note"));
    }

    @Test
    void placesEachChangeSetAtItsIndexAndCountsOnlyThePlacesThatChanged() {
        UUID kept = UUID.randomUUID(), moved = UUID.randomUUID(), placed = UUID.randomUUID();
        var at = Instant.parse("2026-11-27T00:00:00Z");
        var earlier = Instant.parse("2026-11-20T00:00:00Z");
        var actor = new Actor("issuer", "editor", ActorType.HUMAN, "Editor", Set.of());
        var keptPosition = HeroPatchChangePosition.place(kept, 0, earlier, "issuer", "someone");
        var movedPosition = HeroPatchChangePosition.place(moved, 0, earlier, "issuer", "someone");
        var order = List.of(kept, moved, placed);
        when(positions.findAllById(order)).thenReturn(List.of(keptPosition, movedPosition));

        assertThat(history.place(order, at, actor)).isEqualTo(2);

        assertThat(keptPosition.getUpdatedAt()).isEqualTo(earlier);
        assertThat(movedPosition.getPosition()).isEqualTo(1);
        assertThat(movedPosition.getUpdatedAt()).isEqualTo(at);
        assertThat(movedPosition.getUpdatedBySubject()).isEqualTo("editor");
        var saved = ArgumentCaptor.forClass(HeroPatchChangePosition.class);
        verify(positions).save(saved.capture());
        assertThat(saved.getValue().getChangeSetId()).isEqualTo(placed);
        assertThat(saved.getValue().getPosition()).isEqualTo(2);
        assertThat(saved.getValue().isNew()).isTrue();
    }

    private static Header header() {
        var value = mock(Header.class);
        when(value.getId()).thenReturn(UUID.randomUUID());
        return value;
    }

    private static HeroPatchChangeTranslation copy(UUID changeSetId, String locale) {
        var value = new HeroPatchChangeTranslation();
        value.setChangeSetId(changeSetId);
        value.setLocale(locale);
        value.setSummary(locale + " summary");
        return value;
    }

    private static HeroPatchChangeReason reason(UUID changeSetId, String locale) {
        return HeroPatchChangeReason.write(changeSetId, locale, locale + " reason", Instant.EPOCH, "issuer",
                "editor");
    }
}
