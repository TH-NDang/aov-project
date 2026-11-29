package com.wikiaov.hero.internal.traits.application;

import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.Trait;
import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.domain.HeroContent.TraitTranslation;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.skills.persistence.HeroSkillSnapshots;
import com.wikiaov.hero.internal.skills.persistence.HeroSkillSnapshots.KitSkill;
import com.wikiaov.hero.internal.traits.domain.TraitLadder;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Entry;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Kit;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.Standing;
import com.wikiaov.hero.internal.traits.domain.TraitLadder.TraitSkill;
import com.wikiaov.hero.internal.traits.persistence.HeroTraitOrderRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Every trait with the heroes readers see with it in a market today, each placed on the trait's ladder (ADR-029,
 * ADR-040). Heroes and forms are listed, not the heroes that hold forms, from the revisions the hero list shows.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class HeroTraitStandings {
    private static final String DETAIL_LOCALE = "vi-VN";

    private final HeroQueries queries;
    private final HeroSkillSnapshots skills;
    private final HeroForms forms;
    private final HeroTraitOrderRepository orders;

    /** The ladder of every trait in the fixed trait order; a trait no hero has gets an empty ladder. */
    public Map<TraitCode, List<Standing>> read(String region) {
        return read(region, false);
    }

    /**
     * The ladders as {@link #read(String)} gives them; with {@code named}, every skill that gives a trait also carries
     * its name, for the editors who order the heroes.
     */
    public Map<TraitCode, List<Standing>> read(String region, boolean named) {
        var structure = forms.structure();
        Map<UUID, String> codes = new LinkedHashMap<>();
        Map<UUID, UUID> skillSets = new LinkedHashMap<>();
        queries.published(region).forEach((hero, revision) -> {
            if (structure.holdsForms(hero.getId())) {
                return;
            }
            codes.put(hero.getId(), hero.getCode());
            skillSets.put(hero.getId(), revision.sections().get(HeroSection.SKILLS));
        });

        var ids = new HashSet<>(skillSets.values());
        ids.remove(null);
        var traits = skills.traits(ids);
        var kits = skills.kits(ids);
        var names = named ? skills.names(ids, DETAIL_LOCALE) : Map.<UUID, Map<String, String>>of();
        Map<String, Integer> placed = new HashMap<>();
        orders.findAll().forEach(row -> placed.put(row.getTraitCode() + "/" + row.getHeroId(), row.getPosition()));

        Map<TraitCode, List<Entry>> entries = new EnumMap<>(TraitCode.class);
        skillSets.forEach((heroId, skillSetId) -> traits.getOrDefault(skillSetId, List.of()).forEach(trait -> {
            var kit = kit(trait, kits.getOrDefault(skillSetId, Map.of()), names.getOrDefault(skillSetId, Map.of()));
            entries.computeIfAbsent(trait.code(), code -> new ArrayList<>()).add(
                    new Entry(heroId, codes.get(heroId), kit, placed.get(trait.code() + "/" + heroId)));
        }));

        Map<TraitCode, List<Standing>> result = new EnumMap<>(TraitCode.class);
        for (var code : TraitCode.values()) {
            result.put(code, TraitLadder.rank(entries.getOrDefault(code, List.of())));
        }
        return result;
    }

    private static Kit kit(Trait trait, Map<String, KitSkill> kit, Map<String, String> names) {
        var given = trait.skillKeys().stream().map(key -> {
            var skill = kit.get(key);
            return new TraitSkill(key, skill != null && skill.kind() == SkillKind.PASSIVE,
                    skill == null ? null : skill.slot(), names.get(key));
        }).toList();
        var cooldown = trait.skillKeys().stream().map(kit::get).filter(Objects::nonNull)
                .filter(skill -> skill.kind() == SkillKind.ACTIVE).map(KitSkill::cooldown).filter(Objects::nonNull)
                .min(BigDecimal::compareTo).orElse(null);
        return new Kit(given, TraitLadder.control(trait.code(), detail(trait)), cooldown);
    }

    private static String detail(Trait trait) {
        return trait.translations().stream().filter(text -> DETAIL_LOCALE.equals(text.locale())).findFirst()
                .or(() -> trait.translations().stream().findFirst()).map(TraitTranslation::detail).orElse(null);
    }
}
