package com.wikiaov.hero.internal.change.application;

import com.wikiaov.hero.internal.application.HeroCommands.Fork;
import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView.Draft;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView.Line;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView.Mechanic;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView.Patch;
import com.wikiaov.hero.internal.authoring.application.HeroAuthoring;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory.Entry;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangeClassification;
import com.wikiaov.hero.internal.domain.HeroContent.Cause;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.domain.SkillTextRewriter;
import com.wikiaov.hero.internal.sections.persistence.HeroSections;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.RevisionState;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Brings a published revision's skill text up to a later patch: shows what writing the recorded numbers would do, and
 * opens a game-patch draft at that patch with those numbers written, for an editor to finish and publish (ADR-016,
 * 2026-12-02 addendum).
 */
@Service
@Transactional(readOnly = true)
public class HeroSkillTextUpdates {
    private final HeroStore store;
    private final HeroSections sections;
    private final GameplayContexts contexts;
    private final HeroSkillTextReading reading;
    private final HeroAuthoring authoring;

    public HeroSkillTextUpdates(HeroStore store, HeroSections sections, GameplayContexts contexts,
            HeroSkillTextReading reading, HeroAuthoring authoring) {
        this.store = store;
        this.sections = sections;
        this.contexts = contexts;
        this.reading = reading;
        this.authoring = authoring;
    }

    /**
     * Opens a draft at a later patch.
     *
     * @param patchVariantId the patch the draft becomes effective from; every recorded change after the revision's
     *                       patch up to this one is written
     */
    public record DraftInput(
            @NotNull UUID patchVariantId,
            @Size(max = 4000) String changeNote
    ) {
    }

    /**
     * The later patches whose recorded changes alter the revision's skill text, and how each line would apply. Patches
     * from a test build on that the hero already has a version of are that version's to report.
     */
    @PreAuthorize("hasAuthority('catalog:read')")
    public HeroSkillTextView preview(UUID heroId, UUID revisionId) {
        var revision = published(heroId, revisionId);
        var ordinals = ordinals(revision);
        long observed = ordinals.get(revision.effectiveFromPatchVariantId());
        var later = later(revision, ordinals);
        var entries = reading.between(heroId, observed, later.end(), ordinals);
        var report = report(entries, skills(revision));
        return new HeroSkillTextView(revision.id(), revision.effectiveFromPatchVariantId(),
                contexts.patchCode(revision.effectiveFromPatchVariantId()), later.newest(),
                report.patches());
    }

    /** Opens a game-patch draft of the revision at a later patch, with the recorded numbers written into its skills. */
    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public Draft draft(UUID heroId, UUID revisionId, DraftInput input) {
        var revision = published(heroId, revisionId);
        var ordinals = ordinals(revision);
        Long target = input.patchVariantId() == null ? null : ordinals.get(input.patchVariantId());
        if (target == null) {
            throw HeroValidation.invalid("The patch must belong to the revision's ruleset.");
        }
        long observed = ordinals.get(revision.effectiveFromPatchVariantId());
        if (target <= observed) {
            throw HeroValidation.invalid("Choose a patch after the one the revision observed.");
        }
        var later = later(revision, ordinals);
        if (!later.newest() || target > later.end()) {
            throw HeroValidation.invalid("Bring forward the newest published revision of the ruleset.");
        }
        var entries = reading.between(heroId, observed, target, ordinals);
        if (entries.stream().noneMatch(HeroSkillTextReading::touchesText)) {
            throw HeroValidation.invalid("No recorded change up to that patch alters skill text.");
        }

        var skills = skills(revision);
        var report = report(entries, skills);
        String note = input.changeNote() == null || input.changeNote().isBlank()
                ? "Skill numbers of the recorded changes up to patch " + contexts.patchCode(input.patchVariantId())
                : input.changeNote().strip();
        var draft = authoring.fork(heroId,
                new Fork(revision.rulesetId(), revision.id(), Cause.GAME_PATCH, input.patchVariantId(), note));
        if (report.changed()) {
            draft = authoring.update(heroId, draft.id(), HeroSection.SKILLS, draft.version(),
                    new Skills(report.skills(), skills.sources(), skills.traits()), note);
        }
        return new Draft(draft, report.patches());
    }

    private HeroRevisionView published(UUID heroId, UUID revisionId) {
        var revision = store.revision(heroId, revisionId);
        if (revision.state() != RevisionState.PUBLISHED || revision.effectiveFromPatchVariantId() == null) {
            throw HeroValidation.invalid("Only a published revision with a known patch can be brought forward.");
        }
        return revision;
    }

    private Map<UUID, Long> ordinals(HeroRevisionView revision) {
        var ordinals = contexts.rulesetVariants(revision.rulesetId()).stream()
                .collect(Collectors.toMap(PatchVariantReference::id, PatchVariantReference::rulesetOrdinal));
        if (!ordinals.containsKey(revision.effectiveFromPatchVariantId())) {
            throw HeroValidation.invalid("The revision's patch does not belong to its ruleset.");
        }
        return ordinals;
    }

    /**
     * What the hero's later published versions of the ruleset leave to this one.
     *
     * @param newest whether no version replaces this one for readers: none of the same patch was published after it,
     *               and every version of a later patch is of a test build that is not out
     * @param end    the last place whose changes are this version's to take, before the first such test build; a hotfix
     *               that comes out during a test is still written into the version in play (ADR-101)
     */
    private record Later(
            boolean newest,
            long end
    ) {
    }

    private Later later(HeroRevisionView revision, Map<UUID, Long> ordinals) {
        long observed = ordinals.get(revision.effectiveFromPatchVariantId());
        boolean newest = true;
        long end = Long.MAX_VALUE;
        for (var other : store.revisions(revision.heroId())) {
            Long at = other.effectiveFromPatchVariantId() == null
                    ? null
                    : ordinals.get(other.effectiveFromPatchVariantId());
            if (at == null || at < observed || other.state() != RevisionState.PUBLISHED
                    || !other.rulesetId().equals(revision.rulesetId())) {
                continue;
            }
            if (at == observed) {
                newest &= other.publicationSequence() <= revision.publicationSequence();
            } else if (contexts.isTestBuildNotOut(other.effectiveFromPatchVariantId())) {
                end = Math.min(end, at - 1);
            } else {
                newest = false;
            }
        }
        return new Later(newest, end);
    }

    private Skills skills(HeroRevisionView revision) {
        return (Skills) sections.content(HeroSection.SKILLS, revision.sections().get(HeroSection.SKILLS));
    }

    /** Writes each patch's lines in turn, so a later patch starts from the text the earlier one left. */
    private Report report(List<Entry> entries, Skills start) {
        Map<UUID, List<Entry>> byPatch = new LinkedHashMap<>();
        entries.stream().filter(HeroSkillTextReading::touchesText)
                .forEach(entry -> byPatch.computeIfAbsent(entry.header().getPatchVariantId(), k -> new ArrayList<>())
                        .add(entry));

        List<Skill> skills = start.skills();
        boolean changed = false;
        List<Patch> patches = new ArrayList<>();
        for (var patch : byPatch.entrySet()) {
            List<Line> lines = new ArrayList<>();
            List<Mechanic> mechanics = new ArrayList<>();
            for (var entry : patch.getValue()) {
                UUID changeSetId = entry.header().getId();
                var result = SkillTextRewriter.apply(skills, HeroSkillTextReading.lines(entry, true));
                skills = result.skills();
                changed |= result.changed();
                for (var outcome : result.outcomes()) {
                    var line = outcome.line();
                    lines.add(new Line(line.changeId(), changeSetId, line.skillKey(), line.fieldKey(), line.from(),
                            line.to(), outcome.status(), outcome.places(), outcome.locales()));
                }
                entry.changes().stream().sorted(Comparator.comparingInt(HeroChangeClassification::getSortOrder))
                        .filter(MechanicChangeClassification.class::isInstance)
                        .map(MechanicChangeClassification.class::cast)
                        .forEach(mechanic -> mechanics.add(new Mechanic(mechanic.getId(), changeSetId,
                                mechanic.getMechanicKey(), mechanic.getDescription())));
            }
            patches.add(new Patch(patch.getKey(), contexts.patchCode(patch.getKey()), lines, mechanics));
        }
        return new Report(skills, changed, patches);
    }

    private record Report(
            List<Skill> skills,
            boolean changed,
            List<Patch> patches
    ) {
    }
}
