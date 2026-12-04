package com.wikiaov.hero.internal.translation.application;

import com.wikiaov.hero.internal.skills.persistence.entity.SkillSnapshotRow;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinSnapshotRow;
import com.wikiaov.hero.internal.translation.persistence.HeroTranslationCoverageRepository;
import com.wikiaov.hero.internal.translation.persistence.HeroTranslationCoverageRepository.Published;
import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverage.Area;
import com.wikiaov.platform.TranslationCoverage.Entry;
import com.wikiaov.platform.TranslationCoverage.Texts;
import com.wikiaov.platform.TranslationCoverageSource;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The translation coverage of heroes: the profile, each skill and each skin of every hero's newest published revision,
 * whatever its ruleset. Forms are heroes of their own and are listed like any other hero.
 */
@Service
@Transactional(readOnly = true)
public class HeroTranslationCoverage implements TranslationCoverageSource {
    private static final Comparator<Published> NEWEST = Comparator.comparing(Published::getPublishedAt)
            .thenComparingLong(Published::getPublicationSequence);

    private final HeroTranslationCoverageRepository content;

    public HeroTranslationCoverage(HeroTranslationCoverageRepository content) {
        this.content = content;
    }

    @Override
    public List<Entry> translationCoverage() {
        var newest = content.published().stream().collect(Collectors.toMap(Published::getHeroId, revision -> revision,
                BinaryOperator.maxBy(NEWEST)));
        var heroes = newest.values().stream().sorted(Comparator.comparing(Published::getCode)).toList();

        var entries = new ArrayList<Entry>();
        entries.addAll(profiles(heroes));
        entries.addAll(skills(heroes));
        entries.addAll(skins(heroes));
        return entries;
    }

    private List<Entry> profiles(List<Published> heroes) {
        var texts = new HashMap<UUID, Texts>();
        for (var row : content.profiles(heroes.stream().map(Published::getProfileRevisionId).toList())) {
            texts.computeIfAbsent(row.getProfileRevisionId(), ignored -> TranslationCoverage.texts("name", "title",
                    "summary", "lore", "strengths", "weaknesses", "counterTips"))
                    .put(row.getLocale(), "name", row.getName()).put(row.getLocale(), "title", row.getTitle())
                    .put(row.getLocale(), "summary", row.getSummary()).put(row.getLocale(), "lore", row.getLore())
                    .put(row.getLocale(), "strengths", row.getStrengths())
                    .put(row.getLocale(), "weaknesses", row.getWeaknesses())
                    .put(row.getLocale(), "counterTips", row.getCounterTips());
        }

        var entries = new ArrayList<Entry>(heroes.size());
        for (var hero : heroes) {
            var profile = texts.get(hero.getProfileRevisionId());
            if (profile != null) {
                entries.add(new Entry(Area.HERO_PROFILE, hero.getHeroId(), hero.getCode(), null,
                        profile.name("name", hero.getCode()), hero.getRevisionId(), profile.fields()));
            }
        }
        return entries;
    }

    private List<Entry> skills(List<Published> heroes) {
        var ids = heroes.stream().map(Published::getSkillsRevisionId).toList();
        var texts = new HashMap<String, Texts>();
        for (var row : content.skillTexts(ids)) {
            texts.computeIfAbsent(row.getSkillSetRevisionId() + "/" + row.getSkillKey(),
                    ignored -> TranslationCoverage.texts("name", "description", "summary", "variantCondition"))
                    .put(row.getLocale(), "name", row.getName())
                    .put(row.getLocale(), "description", row.getDescription())
                    .put(row.getLocale(), "summary", row.getSummary())
                    .put(row.getLocale(), "variantCondition", row.getVariantCondition());
        }
        Map<UUID, Published> bySkills = heroes.stream()
                .collect(Collectors.toMap(Published::getSkillsRevisionId, hero -> hero, (first, second) -> first));

        var entries = new ArrayList<Entry>();
        var order = Comparator.comparing((SkillSnapshotRow row) -> bySkills.get(row.getSkillSetRevisionId()).getCode())
                .thenComparingInt(SkillSnapshotRow::getDisplayOrder);
        for (var row : content.skills(ids).stream().sorted(order).toList()) {
            var hero = bySkills.get(row.getSkillSetRevisionId());
            var skill = texts.get(row.getSkillSetRevisionId() + "/" + row.getSkillKey());
            if (skill != null) {
                entries.add(new Entry(Area.HERO_SKILL, hero.getHeroId(), hero.getCode(), row.getSkillKey(),
                        skill.name("name", row.getSkillKey()), hero.getRevisionId(), skill.fields()));
            }
        }
        return entries;
    }

    private List<Entry> skins(List<Published> heroes) {
        var ids = heroes.stream().map(Published::getSkinsRevisionId).toList();
        var texts = new HashMap<String, Texts>();
        for (var row : content.skinTexts(ids)) {
            texts.computeIfAbsent(row.getSkinSetRevisionId() + "/" + row.getSkinKey(),
                    ignored -> TranslationCoverage.texts("name", "description", "acquisitionNote"))
                    .put(row.getLocale(), "name", row.getName())
                    .put(row.getLocale(), "description", row.getDescription())
                    .put(row.getLocale(), "acquisitionNote", row.getAcquisitionNote());
        }
        Map<UUID, Published> bySkins = heroes.stream()
                .collect(Collectors.toMap(Published::getSkinsRevisionId, hero -> hero, (first, second) -> first));

        var entries = new ArrayList<Entry>();
        var order = Comparator.comparing((SkinSnapshotRow row) -> bySkins.get(row.getSkinSetRevisionId()).getCode())
                .thenComparingInt(SkinSnapshotRow::getDisplayOrder);
        for (var row : content.skins(ids).stream().sorted(order).toList()) {
            var hero = bySkins.get(row.getSkinSetRevisionId());
            var skin = texts.get(row.getSkinSetRevisionId() + "/" + row.getSkinKey());
            if (skin != null) {
                entries.add(new Entry(Area.HERO_SKIN, hero.getHeroId(), hero.getCode(), row.getSkinKey(),
                        skin.name("name", row.getSkinKey()), hero.getRevisionId(), skin.fields()));
            }
        }
        return entries;
    }
}
