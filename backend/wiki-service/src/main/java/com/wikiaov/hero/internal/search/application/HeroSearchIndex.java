package com.wikiaov.hero.internal.search.application;

import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.profile.persistence.HeroProfileSnapshots;
import com.wikiaov.hero.internal.skills.application.SkillLibraryIcons;
import com.wikiaov.hero.internal.skills.persistence.HeroSkillSnapshots;
import com.wikiaov.hero.internal.skins.application.PublicSkinCatalog;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.CatalogLocales;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the Wiki's site search finds of heroes beyond the hero list (03, hero search index): every skin of the library
 * and every skill of the heroes readers see in a market today, slim. Skills come from the revisions the hero pages
 * show, with the icons those pages draw; skins are those of the skin library.
 */
@Service
@Transactional(readOnly = true)
public class HeroSearchIndex {
    private static final Pattern SLOT_KEY = Pattern.compile("(?:skill|capture-skill)-(\\d+)(?:-\\d+)?");
    private static final Pattern SOURCE_SLOT = Pattern.compile("skill_(\\d+)");

    private final HeroQueries queries;
    private final HeroSkillSnapshots skills;
    private final HeroProfileSnapshots profiles;
    private final SkillLibraryIcons libraryIcons;
    private final PublicSkinCatalog skins;
    private final MediaAssets media;

    public HeroSearchIndex(HeroQueries queries, HeroSkillSnapshots skills, HeroProfileSnapshots profiles,
            SkillLibraryIcons libraryIcons, PublicSkinCatalog skins, MediaAssets media) {
        this.queries = queries;
        this.skills = skills;
        this.profiles = profiles;
        this.libraryIcons = libraryIcons;
        this.skins = skins;
        this.media = media;
    }

    public HeroSearchIndexView read(String region, String locale) {
        HeroValidation.locale(locale);

        List<Entry> entries = new ArrayList<>();
        queries.published(region).forEach((hero, revision) -> entries.add(new Entry(hero.getId(), hero.getCode(),
                revision.sections().get(HeroSection.PROFILE), revision.sections().get(HeroSection.SKILLS))));
        var kits = skills.contents(ids(entries.stream().map(Entry::skillsId).toList()));
        var texts = profiles.contents(ids(entries.stream().map(Entry::profileId).toList()));
        var library = skins.searchIndex(region, locale);
        Map<UUID, List<Skill>> skillsByHero = new HashMap<>();
        for (var entry : entries) {
            var kit = entry.skillsId() == null ? null : kits.get(entry.skillsId());
            skillsByHero.put(entry.heroId(), kit == null ? List.of() : kit.skills());
        }
        var fromLibrary = libraryIcons.forHeroes(skillsByHero);
        var icons = media.findAll(iconIds(skillsByHero, fromLibrary));

        var heroes = entries.stream().sorted(Comparator.comparing(Entry::code)).map(entry -> {
            var profile = entry.profileId() == null ? null : texts.get(entry.profileId());
            var name = profile == null
                    ? null
                    : CatalogLocales.pick(profile.translations(), locale, ProfileTranslation::locale);
            var heroSkills = searchSkills(skillsByHero.get(entry.heroId()),
                    fromLibrary.getOrDefault(entry.heroId(), Map.of()), icons, locale);
            return new HeroSearchIndexView.Hero(entry.heroId(), entry.code(), name == null ? entry.code() : name.name(),
                    library.byHero().getOrDefault(entry.heroId(), List.of()), heroSkills);
        }).filter(hero -> !hero.skins().isEmpty() || !hero.skills().isEmpty()).toList();
        return new HeroSearchIndexView(heroes, library.groups());
    }

    /** A hero's skills in the order of its kit, each named in the reader's language or the nearest one it has. */
    private static List<HeroSearchIndexView.Skill> searchSkills(List<Skill> kit, Map<String, UUID> fromLibrary,
            Map<UUID, MediaAssetReference> icons, String locale) {
        List<HeroSearchIndexView.Skill> result = new ArrayList<>();
        for (var skill : kit.stream()
                .sorted(Comparator.comparingInt(Skill::displayOrder).thenComparing(Skill::skillKey)).toList()) {
            var text = CatalogLocales.pick(skill.translations(), locale, SkillTranslation::locale);
            if (text != null) {
                var icon = icon(icons,
                        skill.iconAssetId() != null ? skill.iconAssetId() : fromLibrary.get(skill.skillKey()));
                result.add(new HeroSearchIndexView.Skill(skill.skillKey(), slot(skill), text.name(), icon));
            }
        }
        return result;
    }

    /**
     * Where a skill sits in the kit, as the hero page labels it: 0 for the passive, the slot the imported source gave
     * an ability, otherwise the slot in its key; nothing when none of these says.
     */
    static @Nullable Integer slot(Skill skill) {
        if (skill.kind() == SkillKind.PASSIVE) {
            return 0;
        }

        var source = skill.effects().stream().filter(effect -> "SOURCE_SNAPSHOT".equals(effect.effectType()))
                .map(effect -> effect.metadata().get("sourceSlot")).filter(Objects::nonNull).findFirst();
        var sourced = source.map(HeroSearchIndex::sourceSlot);
        if (sourced.isPresent()) {
            return sourced.get();
        }
        var key = SLOT_KEY.matcher(skill.skillKey());
        if (!key.matches()) {
            return null;
        }
        int number = Integer.parseInt(key.group(1));
        return number > 0 ? number : null;
    }

    /** The slot an imported source names: a number, or {@code skill_2} as the source writes it. */
    private static @Nullable Integer sourceSlot(Object value) {
        if (value instanceof Number number) {
            double slot = number.doubleValue();
            return slot > 0 && slot == Math.rint(slot) ? (int) slot : null;
        }
        var named = SOURCE_SLOT.matcher(value.toString());
        if (!named.matches()) {
            return null;
        }
        int slot = Integer.parseInt(named.group(1));
        return slot > 0 ? slot : null;
    }

    private static Set<UUID> iconIds(Map<UUID, List<Skill>> skillsByHero, Map<UUID, Map<String, UUID>> fromLibrary) {
        Set<UUID> result = new HashSet<>();
        skillsByHero.values().forEach(kit -> kit.stream().map(Skill::iconAssetId).filter(Objects::nonNull)
                .forEach(result::add));
        fromLibrary.values().forEach(byKey -> result.addAll(byKey.values()));
        return result;
    }

    private static @Nullable String icon(Map<UUID, MediaAssetReference> icons, @Nullable UUID id) {
        var asset = id == null ? null : icons.get(id);
        return asset != null && asset.usable() ? asset.currentVersion().url() : null;
    }

    private static Set<UUID> ids(List<@Nullable UUID> ids) {
        Set<UUID> result = new HashSet<>();
        ids.stream().filter(Objects::nonNull).forEach(result::add);
        return result;
    }

    private record Entry(
            UUID heroId,
            String code,
            @Nullable UUID profileId,
            @Nullable UUID skillsId
    ) {
    }
}
