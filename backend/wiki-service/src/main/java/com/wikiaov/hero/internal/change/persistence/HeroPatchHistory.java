package com.wikiaov.hero.internal.change.persistence;

import com.wikiaov.access.Actor;
import com.wikiaov.hero.internal.change.persistence.HeroPatchChangeSetRepository.Header;
import com.wikiaov.hero.internal.change.persistence.HeroPatchChangeSetRepository.Member;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchAssessment;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangePosition;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeReason;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeSet;
import com.wikiaov.hero.internal.change.persistence.entity.HeroPatchChangeTranslation;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangePrevious;
import com.wikiaov.hero.internal.change.persistence.entity.OtherChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.RoleChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.SkillChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.StatChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.VisualChangeClassification;
import com.wikiaov.hero.internal.domain.HeroChanges;
import com.wikiaov.hero.internal.domain.HeroChanges.Change;
import com.wikiaov.hero.internal.domain.HeroChanges.MechanicChange;
import com.wikiaov.hero.internal.domain.HeroChanges.OtherChange;
import com.wikiaov.hero.internal.domain.HeroChanges.RoleChange;
import com.wikiaov.hero.internal.domain.HeroChanges.SkillChange;
import com.wikiaov.hero.internal.domain.HeroChanges.StatChange;
import com.wikiaov.hero.internal.domain.HeroChanges.Summary;
import com.wikiaov.hero.internal.domain.HeroChanges.VisualChange;
import com.wikiaov.platform.CatalogLocales;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Repository;

/** Owns append-only patch facts and batches the localized history read. */
@Repository
public class HeroPatchHistory {
    private final HeroPatchChangeSetRepository changeSets;
    private final HeroPatchChangeTranslationRepository translations;
    private final HeroChangeClassificationRepository changes;
    private final HeroPatchAssessmentRepository assessments;
    private final MechanicChangeRepository mechanics;
    private final MechanicChangePreviousRepository previous;
    private final HeroPatchChangePositionRepository positions;
    private final HeroChangeSetRewriteRepository rewrites;
    private final HeroPatchChangeReasonRepository reasons;

    public HeroPatchHistory(HeroPatchChangeSetRepository changeSets, HeroPatchChangeTranslationRepository translations,
            HeroChangeClassificationRepository changes, HeroPatchAssessmentRepository assessments,
            MechanicChangeRepository mechanics, MechanicChangePreviousRepository previous,
            HeroPatchChangePositionRepository positions, HeroChangeSetRewriteRepository rewrites,
            HeroPatchChangeReasonRepository reasons) {
        this.changeSets = changeSets;
        this.translations = translations;
        this.changes = changes;
        this.assessments = assessments;
        this.mechanics = mechanics;
        this.previous = previous;
        this.positions = positions;
        this.rewrites = rewrites;
        this.reasons = reasons;
    }

    public void create(UUID id, UUID variantId, HeroChanges.Record input,
            Instant createdAt, Actor actor) {
        var value = new HeroPatchChangeSet();
        value.setId(id);
        value.setPatchVariantId(variantId);
        value.setHeroId(input.heroId());
        value.setFromHeroRevisionId(input.fromHeroRevisionId());
        value.setToHeroRevisionId(input.toHeroRevisionId());
        value.setSourceKind(input.source());
        value.setSourceUrl(input.sourceUrl());
        value.setIntroducesHero(input.introduces());
        value.setCreatedAt(createdAt);
        value.setCreatedByIssuer(actor.issuer());
        value.setCreatedBySubject(actor.subject());

        changeSets.saveAndFlush(value);
    }

    public void appendTranslation(UUID changeSetId, Summary summary) {
        var value = new HeroPatchChangeTranslation();
        value.setChangeSetId(changeSetId);
        value.setLocale(summary.locale());
        value.setSummary(summary.summary());

        translations.save(value);
    }

    /** Appends one line and returns its id. */
    public UUID appendChange(UUID changeSetId, int order, Change change) {
        HeroChangeClassification value = switch (change) {
            case StatChange input -> stat(input);
            case SkillChange input -> skill(input);
            case RoleChange input -> role(input);
            case VisualChange input -> visual(input);
            case MechanicChange input -> mechanic(input);
            case OtherChange input -> other(input);
        };

        value.setId(UUID.randomUUID());
        value.setChangeSetId(changeSetId);
        value.setChangeKind(change.changeKind());
        value.setSortOrder(order);

        changes.save(value);
        return value.getId();
    }

    /**
     * Rewrites a recorded change set in place (ADR-016, 2026-11-27): the source link, the summaries of the given
     * locales and every line. What a mechanic did before moves to the first new line of the same mechanic and is
     * dropped when no line names that mechanic any more.
     */
    public void rewrite(UUID changeSetId, String sourceUrl, List<Summary> summaries, List<Change> lines) {
        var kept = previousByMechanic(changeSetId);

        rewrites.openRewrite();
        rewrites.replaceSourceUrl(changeSetId, sourceUrl);
        rewrites.deleteTranslations(changeSetId, summaries.stream().map(Summary::locale).toList());
        rewrites.deletePrevious(changeSetId);
        rewrites.deleteLines(changeSetId);

        summaries.forEach(summary -> appendTranslation(changeSetId, summary));
        int order = 0;
        for (var line : lines) {
            UUID id = appendChange(changeSetId, order++, line);
            var earlier = line instanceof MechanicChange mechanic ? kept.remove(mechanic.mechanicKey()) : null;
            if (earlier != null) {
                previous.save(movedPrevious(earlier, id));
            }
        }
        previous.flush();
    }

    private Map<String, MechanicChangePrevious> previousByMechanic(UUID changeSetId) {
        var keys = mechanics.findByChangeSetIdInOrderBySortOrderAscIdAsc(List.of(changeSetId)).stream()
                .collect(Collectors.toMap(MechanicChangeClassification::getId,
                        MechanicChangeClassification::getMechanicKey));
        var kept = new HashMap<String, MechanicChangePrevious>();
        previous.findAllById(keys.keySet()).forEach(value -> kept.putIfAbsent(keys.get(value.getMechanicChangeId()),
                value));
        return kept;
    }

    private static MechanicChangePrevious movedPrevious(MechanicChangePrevious earlier, UUID mechanicChangeId) {
        var value = new MechanicChangePrevious();
        value.setMechanicChangeId(mechanicChangeId);
        value.setDescription(earlier.getDescription());
        value.setSourceUrl(earlier.getSourceUrl());
        value.setCreatedAt(earlier.getCreatedAt());
        value.setCreatedByIssuer(earlier.getCreatedByIssuer());
        value.setCreatedBySubject(earlier.getCreatedBySubject());

        return value;
    }

    public Optional<MechanicChangeClassification> mechanicChange(UUID id) {
        return mechanics.findById(id);
    }

    public boolean hasPrevious(UUID mechanicChangeId) {
        return previous.existsById(mechanicChangeId);
    }

    /** Adds what a mechanic did before its change; the change itself is never rewritten. */
    public void appendPrevious(UUID mechanicChangeId, String description, String sourceUrl, Instant createdAt,
            Actor actor) {
        var value = new MechanicChangePrevious();
        value.setMechanicChangeId(mechanicChangeId);
        value.setDescription(description);
        value.setSourceUrl(sourceUrl);
        value.setCreatedAt(createdAt);
        value.setCreatedByIssuer(actor.issuer());
        value.setCreatedBySubject(actor.subject());

        previous.saveAndFlush(value);
    }

    public Optional<Header> header(UUID changeSetId) {
        return changeSets.header(changeSetId);
    }

    public Optional<UUID> heroId(UUID changeSetId) {
        return changeSets.findHeroId(changeSetId);
    }

    /** The patch variant that introduced each hero that has one (ADR-016). */
    public Map<UUID, UUID> introductions() {
        return changeSets.introductions().stream().collect(Collectors.toMap(
                HeroPatchChangeSetRepository.Introduction::getHeroId,
                HeroPatchChangeSetRepository.Introduction::getPatchVariantId));
    }

    public boolean introduced(UUID heroId) {
        return changeSets.existsByHeroIdAndIntroducesHeroTrue(heroId);
    }

    public boolean introduces(UUID changeSetId) {
        return changeSets.existsByIdAndIntroducesHeroTrue(changeSetId);
    }

    public Optional<HeroPatchAssessment> assessment(UUID changeSetId) {
        return assessments.findById(changeSetId);
    }

    public void saveAssessment(HeroPatchAssessment assessment) {
        assessments.saveAndFlush(assessment);
    }

    public Optional<HeroPatchChangeReason> reason(UUID changeSetId, String locale) {
        return reasons.findById(new HeroPatchChangeReason.Key(changeSetId, locale));
    }

    /** Saves the reason and returns it with the version it now has. */
    public HeroPatchChangeReason saveReason(HeroPatchChangeReason reason) {
        return reasons.saveAndFlush(reason);
    }

    public void removeReason(HeroPatchChangeReason reason) {
        reasons.delete(reason);
        reasons.flush();
    }

    public List<Member> members(UUID variantId) {
        return changeSets.membersOfVariant(variantId);
    }

    /** Gives each change set its index in the list and returns how many places changed. */
    public int place(List<UUID> changeSetIds, Instant at, Actor actor) {
        var current = positions.findAllById(changeSetIds).stream()
                .collect(Collectors.toMap(HeroPatchChangePosition::getChangeSetId, Function.identity()));

        int moved = 0;
        for (int index = 0; index < changeSetIds.size(); index++) {
            var id = changeSetIds.get(index);
            var position = current.get(id);
            if (position == null) {
                positions.save(HeroPatchChangePosition.place(id, index, at, actor.issuer(), actor.subject()));
                moved++;
            } else if (position.getPosition() != index) {
                position.move(index, at, actor.issuer(), actor.subject());
                moved++;
            }
        }
        positions.flush();

        return moved;
    }

    public List<Entry> forVariant(UUID variantId, String locale) {
        return entries(changeSets.historyForVariant(variantId), locale);
    }

    public List<Entry> forHero(UUID heroId, String locale) {
        return entries(changeSets.historyForHero(heroId), locale);
    }

    private List<Entry> entries(List<Header> headers, String locale) {
        if (headers.isEmpty()) {
            return List.of();
        }

        var ids = headers.stream().map(Header::getId).toList();
        var assessmentById = assessments.findAllById(ids).stream()
                .collect(Collectors.toMap(HeroPatchAssessment::getChangeSetId, Function.identity()));
        var copyById = translations.findByChangeSetIdIn(ids).stream()
                .collect(Collectors.groupingBy(HeroPatchChangeTranslation::getChangeSetId));
        var reasonsById = reasons.findByChangeSetIdIn(ids).stream()
                .collect(Collectors.groupingBy(HeroPatchChangeReason::getChangeSetId));
        var facts = changes.findByChangeSetIdIn(ids);
        var changesById = facts.stream().collect(Collectors.groupingBy(HeroChangeClassification::getChangeSetId));
        var mechanicIds = facts.stream().filter(MechanicChangeClassification.class::isInstance)
                .map(HeroChangeClassification::getId).toList();
        var previousById = mechanicIds.isEmpty()
                ? Map.<UUID, MechanicChangePrevious>of()
                : previous.findAllById(mechanicIds).stream()
                        .collect(Collectors.toMap(MechanicChangePrevious::getMechanicChangeId, Function.identity()));

        var preferred = CatalogLocales.preference(locale, HeroPatchChangeTranslation::getLocale);

        return headers.stream().map(header -> new Entry(header, assessmentById.get(header.getId()),
                copyById.getOrDefault(header.getId(), List.of()).stream().min(preferred).orElse(null),
                CatalogLocales.pick(reasonsById.getOrDefault(header.getId(), List.of()), locale,
                        HeroPatchChangeReason::getLocale),
                changesById.getOrDefault(header.getId(), List.of()), previousById)).toList();
    }

    /**
     * A change set with its facts and, by mechanic change id, what those mechanics did before. The translation and the
     * reason are the ones a reader of the requested locale sees, each falling back on its own.
     */
    public record Entry(
            Header header,
            HeroPatchAssessment assessment,
            HeroPatchChangeTranslation translation,
            HeroPatchChangeReason reason,
            List<HeroChangeClassification> changes,
            Map<UUID, MechanicChangePrevious> previous
    ) {
    }

    private static StatChangeClassification stat(StatChange input) {
        var value = new StatChangeClassification();
        value.setStatKey(input.statKey());
        value.setOldValue(input.oldValue());
        value.setNewValue(input.newValue());
        value.setUnitCode(input.unit());

        return value;
    }

    private static SkillChangeClassification skill(SkillChange input) {
        var value = new SkillChangeClassification();
        value.setSkillKey(input.skillKey());
        value.setFieldKey(input.fieldKey());
        value.setOldValue(input.oldValue());
        value.setNewValue(input.newValue());

        return value;
    }

    private static RoleChangeClassification role(RoleChange input) {
        var value = new RoleChangeClassification();
        value.setRoleCode(input.roleCode());
        value.setAdded(input.added());

        return value;
    }

    private static VisualChangeClassification visual(VisualChange input) {
        var value = new VisualChangeClassification();
        value.setMediaRole(input.mediaRole());
        value.setOldAssetId(input.oldAssetId());
        value.setNewAssetId(input.newAssetId());

        return value;
    }

    private static MechanicChangeClassification mechanic(MechanicChange input) {
        var value = new MechanicChangeClassification();
        value.setMechanicKey(input.mechanicKey());
        value.setDescription(input.description());

        return value;
    }

    private static OtherChangeClassification other(OtherChange input) {
        var value = new OtherChangeClassification();
        value.setDescription(input.description());

        return value;
    }
}
