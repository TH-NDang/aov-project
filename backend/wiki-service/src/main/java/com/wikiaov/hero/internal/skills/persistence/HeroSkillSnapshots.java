package com.wikiaov.hero.internal.skills.persistence;

import com.wikiaov.access.Actor;
import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillStateIcon;
import com.wikiaov.hero.internal.domain.HeroContent.SkillStateText;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroContent.Trait;
import com.wikiaov.hero.internal.domain.HeroContent.TraitTranslation;
import com.wikiaov.hero.internal.domain.HeroEvaluations;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.sections.persistence.HeroSectionLifecycle;
import com.wikiaov.hero.internal.sections.persistence.HeroSectionSnapshots;
import com.wikiaov.hero.internal.sections.persistence.HeroSectionSources;
import com.wikiaov.hero.internal.sections.persistence.SectionRevisionRepository;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillEffectRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillIdentityRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillSnapshotRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillStateIconRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillStateTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitSkillRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillsRevision;
import java.time.Instant;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class HeroSkillSnapshots implements HeroSectionSnapshots {
    private final SkillsRevisionRepository revisions;
    private final SkillIdentityRepository identities;
    private final SkillSnapshotRepository snapshots;
    private final SkillTranslationRepository translations;
    private final SkillEffectRepository effects;
    private final SkillStateIconRepository stateIcons;
    private final SkillStateTranslationRepository stateTexts;
    private final SkillTraitRepository traits;
    private final SkillTraitSkillRepository traitSkills;
    private final SkillTraitTranslationRepository traitTexts;
    private final HeroSectionLifecycle lifecycle;
    private final HeroSectionSources sources;

    @Override
    public HeroSection section() {
        return HeroSection.SKILLS;
    }

    @Override
    public SectionRevisionRepository<?> revisions() {
        return revisions;
    }

    @Override
    public UUID create(UUID heroId, Object content, Actor actor, Instant at) {
        var revision = lifecycle.create(revisions, new SkillsRevision(), heroId, actor, at);
        if (content != null) {
            var value = (Skills) content;
            value.skills().forEach(skill -> save(heroId, revision.getId(), skill, at));
            saveTraits(revision.getId(), value.traits());
            sources.save(section(), revision.getId(), value.sources());
        }
        revisions.flush();
        return revision.getId();
    }

    private void save(UUID heroId, UUID revisionId, Skill skill, Instant at) {
        if (identities.findById(new SkillIdentityRow.Key(heroId, skill.skillKey())).isEmpty()) {
            identities.save(new SkillIdentityRow(heroId, skill.skillKey(), at));
        }
        identities.flush();
        snapshots.saveAndFlush(new SkillSnapshotRow(revisionId, heroId, skill.skillKey(), skill.kind(),
                skill.formKey(), skill.displayOrder(), skill.iconAssetId(), skill.variantKind()));
        translations.saveAll(skill.translations().stream().map(t -> new SkillTranslationRow(revisionId,
                skill.skillKey(), t.locale(), t.name(), t.description(), t.summary(), t.condition())).toList());
        for (int n = 0; n < skill.effects().size(); n++) {
            var effect = skill.effects().get(n);
            effects.save(new SkillEffectRow(revisionId, skill.skillKey(), n, effect.effectType(), effect.metadata()));
        }
        saveStates(revisionId, skill);
    }

    /** The texts of a state refer to its row, so they are written after it. */
    private void saveStates(UUID revisionId, Skill skill) {
        for (int n = 0; n < skill.stateIcons().size(); n++) {
            int order = n;
            var icon = skill.stateIcons().get(n);
            stateIcons.saveAndFlush(
                    new SkillStateIconRow(revisionId, skill.skillKey(), order, icon.assetId(), icon.label().strip()));
            stateTexts.saveAll(icon.translations().stream().map(text -> SkillStateTranslationRow.of(revisionId,
                    skill.skillKey(), order, text.locale(), text.condition(), text.effect())).toList());
        }
    }

    /** Traits refer to skills of the same revision, so they are written after every skill row exists. */
    private void saveTraits(UUID revisionId, List<Trait> list) {
        if (list == null || list.isEmpty()) {
            return;
        }

        for (var trait : list) {
            var code = trait.code();
            traits.saveAndFlush(SkillTraitRow.of(revisionId, code));
            traitSkills.saveAll(trait.skillKeys().stream()
                    .map(key -> SkillTraitSkillRow.of(revisionId, code, key.strip())).toList());
            traitTexts.saveAll(trait.translations().stream()
                    .map(text -> SkillTraitTranslationRow.of(revisionId, code, text.locale(), text.detail().strip()))
                    .toList());
        }
    }

    /** The trait codes of many skill sets in three queries, for lists that cover every hero. */
    public Map<UUID, List<Trait>> traits(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }

        var codes = traits.findBySkillSetRevisionIdIn(ids).stream()
                .collect(Collectors.groupingBy(SkillTraitRow::getSkillSetRevisionId));
        if (codes.isEmpty()) {
            return Map.of();
        }
        var keys = traitSkills.findBySkillSetRevisionIdIn(ids).stream()
                .collect(Collectors.groupingBy(row -> row.getSkillSetRevisionId() + "/" + row.getTraitCode()));
        var texts = traitTexts.findBySkillSetRevisionIdIn(ids).stream()
                .collect(Collectors.groupingBy(row -> row.getSkillSetRevisionId() + "/" + row.getTraitCode()));

        Map<UUID, List<Trait>> result = new HashMap<>();
        codes.forEach((id, rows) -> result.put(id, HeroEvaluations.normalize(rows.stream().map(row -> {
            String key = id + "/" + row.getTraitCode();
            return new Trait(row.getTraitCode(),
                    keys.getOrDefault(key, List.of()).stream().map(SkillTraitSkillRow::getSkillKey).toList(),
                    texts.getOrDefault(key, List.of()).stream()
                            .map(text -> new TraitTranslation(text.getLocale(), text.getDetail())).toList());
        }).toList())));
        return result;
    }

    @Override
    public Skills content(UUID id) {
        return contents(Collections.singletonList(id)).get(id);
    }

    /** Reads many snapshots in a bounded number of queries, for lists that cover every hero. */
    public Map<UUID, Skills> contents(Collection<UUID> ids) {
        var references = sources.find(section(), ids);
        var skills = snapshots.findBySkillSetRevisionIdIn(ids, Sort.by("displayOrder")).stream()
                .collect(Collectors.groupingBy(SkillSnapshotRow::getSkillSetRevisionId));
        // Without a skill there are no child rows, so those tables need no query.
        Map<UUID, Map<String, List<SkillTranslationRow>>> texts = skills.isEmpty()
                ? Collections.emptyMap()
                : translations.findBySkillSetRevisionIdIn(ids, Sort.by("locale")).stream()
                        .collect(Collectors.groupingBy(SkillTranslationRow::getSkillSetRevisionId,
                                Collectors.groupingBy(SkillTranslationRow::getSkillKey)));
        Map<UUID, Map<String, List<SkillEffectRow>>> skillEffects = skills.isEmpty()
                ? Collections.emptyMap()
                : effects.findBySkillSetRevisionIdIn(ids, Sort.by("effectOrder")).stream()
                        .collect(Collectors.groupingBy(SkillEffectRow::getSkillSetRevisionId,
                                Collectors.groupingBy(SkillEffectRow::getSkillKey)));
        Map<UUID, Map<String, List<SkillStateIconRow>>> skillIcons = skills.isEmpty()
                ? Collections.emptyMap()
                : stateIcons.findBySkillSetRevisionIdIn(ids, Sort.by("iconOrder")).stream()
                        .collect(Collectors.groupingBy(SkillStateIconRow::getSkillSetRevisionId,
                                Collectors.groupingBy(SkillStateIconRow::getSkillKey)));

        // Few skills have a state, so its texts are read only for a set that has one.
        Map<UUID, Map<String, List<SkillStateTranslationRow>>> stateRows = skillIcons.isEmpty()
                ? Collections.emptyMap()
                : stateTexts.findBySkillSetRevisionIdIn(skillIcons.keySet(), Sort.by("locale")).stream()
                        .collect(Collectors.groupingBy(SkillStateTranslationRow::getSkillSetRevisionId,
                                Collectors.groupingBy(HeroSkillSnapshots::stateOf)));

        Map<UUID, List<Trait>> traitsById = skills.isEmpty() ? Map.of() : traits(ids);

        Map<UUID, Skills> result = new HashMap<>();
        for (UUID id : ids) {
            var skillTexts = texts.getOrDefault(id, Map.of());
            var effectRows = skillEffects.getOrDefault(id, Map.of());
            var iconRows = skillIcons.getOrDefault(id, Map.of());
            var iconTexts = stateRows.getOrDefault(id, Map.of());
            result.put(id, new Skills(skills.getOrDefault(id, List.of()).stream().map(skill -> new Skill(
                    skill.getSkillKey(), skill.getKind(), skill.getFormKey(),
                    skill.getDisplayOrder(), skill.getIconAssetId(),
                    skillTexts.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(t -> new SkillTranslation(t.getLocale(), t.getName(), t.getDescription(),
                                    t.getSummary(), t.getVariantCondition()))
                            .toList(),
                    effectRows.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(effect -> new Effect(effect.getEffectType(), effect.getMetadata())).toList(),
                    iconRows.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(icon -> new SkillStateIcon(icon.getAssetId(), icon.getLabel(),
                                    iconTexts.getOrDefault(stateOf(icon), List.of()).stream()
                                            .map(text -> new SkillStateText(text.getLocale(), text.getStateCondition(),
                                                    text.getEffect()))
                                            .toList()))
                            .toList(),
                    skill.getVariantKind()))
                    .toList(),
                    references.getOrDefault(id, List.of()), traitsById.getOrDefault(id, List.of())));
        }
        return result;
    }

    private static String stateOf(SkillStateIconRow row) {
        return row.getSkillKey() + "/" + row.getIconOrder();
    }

    private static String stateOf(SkillStateTranslationRow row) {
        return row.getSkillKey() + "/" + row.getIconOrder();
    }

    @Override
    public void publish(UUID id, UUID heroId) {
        lifecycle.publish(revisions, id, heroId);
    }
}
