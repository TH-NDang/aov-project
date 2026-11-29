package com.wikiaov.hero.internal.skills.persistence;

import com.wikiaov.access.Actor;
import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillStateIcon;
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
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitSkillRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTraitTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillTranslationRow;
import com.wikiaov.hero.internal.skills.persistence.entity.SkillsRevision;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class HeroSkillSnapshots implements HeroSectionSnapshots {
    private static final Pattern VARIANT_KEY = Pattern.compile("skill-(\\d+)-(\\d+)");
    private static final Pattern CAPTURED_KEY = Pattern.compile("capture-skill-(\\d+)");

    private final SkillsRevisionRepository revisions;
    private final SkillIdentityRepository identities;
    private final SkillSnapshotRepository snapshots;
    private final SkillTranslationRepository translations;
    private final SkillEffectRepository effects;
    private final SkillStateIconRepository stateIcons;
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
                skill.formKey(), skill.displayOrder(), skill.iconAssetId()));
        translations.saveAll(skill.translations().stream().map(t -> new SkillTranslationRow(revisionId,
                skill.skillKey(), t.locale(), t.name(), t.description(), t.summary())).toList());
        for (int n = 0; n < skill.effects().size(); n++) {
            var effect = skill.effects().get(n);
            effects.save(new SkillEffectRow(revisionId, skill.skillKey(), n, effect.effectType(), effect.metadata()));
        }
        for (int n = 0; n < skill.stateIcons().size(); n++) {
            var icon = skill.stateIcons().get(n);
            stateIcons
                    .save(new SkillStateIconRow(revisionId, skill.skillKey(), n, icon.assetId(), icon.label().strip()));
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

    /**
     * A skill as the trait ladder reads it.
     *
     * @param cooldown the shortest level 1 cooldown its snapshot shows, in seconds
     * @param slot     where it sits in the kit as the game numbers it, 0 the passive; {@code null} when unknown
     */
    public record KitSkill(
            SkillKind kind,
            BigDecimal cooldown,
            Integer slot
    ) {
    }

    /** The kind, cooldown and slot of every skill of many skill sets in two queries, by revision and skill key. */
    public Map<UUID, Map<String, KitSkill>> kits(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }

        Map<String, BigDecimal> cooldowns = new HashMap<>();
        Map<String, Integer> slots = new HashMap<>();
        effects.findSnapshotFacts(ids).forEach(row -> {
            String key = row.getRevisionId() + "/" + row.getSkillKey();
            if (row.getSeconds() != null) {
                cooldowns.merge(key, new BigDecimal(row.getSeconds()), BigDecimal::min);
            }
            sourceSlot(row.getSlot()).ifPresent(slot -> slots.putIfAbsent(key, slot));
        });

        Map<UUID, Map<String, KitSkill>> result = new HashMap<>();
        snapshots.findBySkillSetRevisionIdIn(ids, Sort.by("displayOrder")).forEach(row -> {
            String key = row.getSkillSetRevisionId() + "/" + row.getSkillKey();
            var slot = slots.containsKey(key) ? slots.get(key) : keySlot(row.getSkillKey());
            result.computeIfAbsent(row.getSkillSetRevisionId(), id -> new HashMap<>()).put(row.getSkillKey(),
                    new KitSkill(row.getKind(), cooldowns.get(key), slot));
        });
        return result;
    }

    /** The names of every skill of many skill sets in one language, or in the first language a skill has. */
    public Map<UUID, Map<String, String>> names(Collection<UUID> ids, String locale) {
        if (ids.isEmpty()) {
            return Map.of();
        }

        Map<UUID, Map<String, String>> result = new HashMap<>();
        for (var row : translations.findNames(ids)) {
            var names = result.computeIfAbsent(UUID.fromString(row.getRevisionId()), id -> new HashMap<>());
            if (locale.equals(row.getLocale())) {
                names.put(row.getSkillKey(), row.getName());
            } else {
                names.putIfAbsent(row.getSkillKey(), row.getName());
            }
        }
        return result;
    }

    /** The slot an imported source gave a skill, a whole number from 0; it wins over the slot in the skill key. */
    private static Optional<Integer> sourceSlot(String value) {
        if (value == null) {
            return Optional.empty();
        }
        var number = new BigDecimal(value);
        return number.signum() >= 0 && number.stripTrailingZeros().scale() <= 0
                ? Optional.of(number.intValueExact())
                : Optional.empty();
    }

    /** The slot a skill key names: "skill-2-1" is the second ability, a captured passive the passive. */
    private static Integer keySlot(String skillKey) {
        var variant = VARIANT_KEY.matcher(skillKey);
        if (variant.matches()) {
            return Integer.valueOf(variant.group(1));
        }
        if ("capture-passive".equals(skillKey)) {
            return 0;
        }
        var captured = CAPTURED_KEY.matcher(skillKey);
        return captured.matches() ? Integer.valueOf(captured.group(1)) : null;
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

        Map<UUID, List<Trait>> traitsById = skills.isEmpty() ? Map.of() : traits(ids);

        Map<UUID, Skills> result = new HashMap<>();
        for (UUID id : ids) {
            var skillTexts = texts.getOrDefault(id, Map.of());
            var effectRows = skillEffects.getOrDefault(id, Map.of());
            var iconRows = skillIcons.getOrDefault(id, Map.of());
            result.put(id, new Skills(skills.getOrDefault(id, List.of()).stream().map(skill -> new Skill(
                    skill.getSkillKey(), skill.getKind(), skill.getFormKey(),
                    skill.getDisplayOrder(), skill.getIconAssetId(),
                    skillTexts.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(t -> new SkillTranslation(t.getLocale(), t.getName(), t.getDescription(),
                                    t.getSummary()))
                            .toList(),
                    effectRows.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(effect -> new Effect(effect.getEffectType(), effect.getMetadata())).toList(),
                    iconRows.getOrDefault(skill.getSkillKey(), List.of()).stream()
                            .map(icon -> new SkillStateIcon(icon.getAssetId(), icon.getLabel())).toList()))
                    .toList(),
                    references.getOrDefault(id, List.of()), traitsById.getOrDefault(id, List.of())));
        }
        return result;
    }

    @Override
    public void publish(UUID id, UUID heroId) {
        lifecycle.publish(revisions, id, heroId);
    }
}
