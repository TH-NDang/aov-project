package com.wikiaov.hero.internal.domain;

import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What a hero's skills say about the damage it deals, so a build can be checked against the hero (ADR-054): which
 * skills grow with attack damage or ability power, read from the skill text, and which deal physical, magic or true
 * damage, read from the game's own damage tags or, for a skill the game tagged with no damage type, from its text.
 * Facts only: which items suit such a kit is decided where builds are entered.
 */
public final class HeroKits {
    /** The effect that keeps what the game's own skill screen showed, tags included. */
    static final String SOURCE_SNAPSHOT = "SOURCE_SNAPSHOT";

    private static final Pattern MARKUP = Pattern.compile("<[^>]*>");
    private static final Pattern SPACES = Pattern.compile("\\s+");

    /**
     * A share of attack damage or ability power: "(+90% attack damage)" or "per 100 bonus ability power", in the
     * Vietnamese and English wording of the game. Group 1 names the stat.
     */
    private static final List<Pattern> SCALING = List.of(
            Pattern.compile("(?:[\\d.,/]+\\s*%|mỗi\\s+[\\d.,]+\\s*(?:điểm\\s+)?)\\s*công\\s+(vật lý|phép)",
                    Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
            Pattern.compile(
                    "(?:[\\d.,/]+\\s*%|per\\s+[\\d.,]+)\\s*(?:of\\s+)?(?:the\\s+)?(?:bonus\\s+|total\\s+|extra\\s+)?"
                            + "(attack damage|physical attack|ability power|magic attack)",
                    Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE));

    /** Damage of a kind named in the text, group 1 naming the kind. */
    private static final List<Pattern> DAMAGE = List.of(
            Pattern.compile("sát thương\\s+(vật lý|phép|chuẩn)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
            Pattern.compile("(physical|magic|magical|true) damage", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE));

    /** Words that make the stat or damage named next something the hero takes less of, not something it deals. */
    private static final Pattern LESSENED = Pattern.compile(
            "(?:giảm|chặn|miễn|kháng|hấp thụ|chống|reduc\\w*|lower\\w*|block\\w*|immun\\w*|resist\\w*|absorb\\w*)"
                    + "(?:\\s+\\S+){0,2}\\s*$",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private HeroKits() {
    }

    public record Kit(
            List<String> attackScaling,
            List<String> magicScaling,
            List<String> physicalDamage,
            List<String> magicDamage,
            List<String> trueDamage
    ) {
        /** One kit for a hero that holds forms: what any of its forms does. */
        public static Kit union(Collection<Kit> kits) {
            Set<String> attack = new LinkedHashSet<>(), magic = new LinkedHashSet<>(), physical = new LinkedHashSet<>(),
                    magical = new LinkedHashSet<>(), trueDamage = new LinkedHashSet<>();
            kits.forEach(kit -> {
                attack.addAll(kit.attackScaling());
                magic.addAll(kit.magicScaling());
                physical.addAll(kit.physicalDamage());
                magical.addAll(kit.magicDamage());
                trueDamage.addAll(kit.trueDamage());
            });
            return new Kit(List.copyOf(attack), List.copyOf(magic), List.copyOf(physical), List.copyOf(magical),
                    List.copyOf(trueDamage));
        }
    }

    private enum Kind {
        PHYSICAL,
        MAGIC,
        TRUE
    }

    public static Kit read(List<Skill> skills) {
        List<String> attack = new ArrayList<>(), magic = new ArrayList<>(), physical = new ArrayList<>(),
                magical = new ArrayList<>(), trueDamage = new ArrayList<>();
        for (var skill : skills) {
            var texts = skill.translations().stream().map(SkillTranslation::description).map(HeroKits::plain)
                    .toList();
            Set<Kind> scales = scaling(texts);
            if (scales.contains(Kind.PHYSICAL)) {
                attack.add(skill.skillKey());
            }
            if (scales.contains(Kind.MAGIC)) {
                magic.add(skill.skillKey());
            }

            Set<Kind> kinds = tagged(skill.effects());
            if (kinds.isEmpty()) {
                kinds = written(texts);
            }
            if (kinds.contains(Kind.PHYSICAL)) {
                physical.add(skill.skillKey());
            }
            if (kinds.contains(Kind.MAGIC)) {
                magical.add(skill.skillKey());
            }
            if (kinds.contains(Kind.TRUE)) {
                trueDamage.add(skill.skillKey());
            }
        }
        return new Kit(List.copyOf(attack), List.copyOf(magic), List.copyOf(physical), List.copyOf(magical),
                List.copyOf(trueDamage));
    }

    private static Set<Kind> scaling(List<String> texts) {
        Set<Kind> kinds = new LinkedHashSet<>();
        for (var text : texts) {
            for (var pattern : SCALING) {
                Matcher matcher = pattern.matcher(text);
                while (matcher.find()) {
                    if (!lessened(text, matcher.start())) {
                        kinds.add(kind(matcher.group(1)));
                    }
                }
            }
        }
        kinds.remove(null);
        return kinds;
    }

    /** The damage types the game's own tags give the skill; mixed damage counts as both physical and magic. */
    private static Set<Kind> tagged(List<Effect> effects) {
        Set<Kind> kinds = new LinkedHashSet<>();
        for (var effect : effects) {
            if (!SOURCE_SNAPSHOT.equals(effect.effectType())
                    || !(effect.metadata().get("tags") instanceof List<?> tags)) {
                continue;
            }
            for (var tag : tags) {
                if (!(tag instanceof String text)) {
                    continue;
                }
                switch (plain(text).toLowerCase(Locale.ROOT)) {
                    case "vật lý", "physical" -> kinds.add(Kind.PHYSICAL);
                    case "phép", "magic" -> kinds.add(Kind.MAGIC);
                    case "chuẩn", "true damage", "true" -> kinds.add(Kind.TRUE);
                    case "st hỗn hợp", "mixed damage" -> {
                        kinds.add(Kind.PHYSICAL);
                        kinds.add(Kind.MAGIC);
                    }
                    default -> {
                    }
                }
            }
        }
        return kinds;
    }

    private static Set<Kind> written(List<String> texts) {
        Set<Kind> kinds = new LinkedHashSet<>();
        for (var text : texts) {
            for (var pattern : DAMAGE) {
                Matcher matcher = pattern.matcher(text);
                while (matcher.find()) {
                    if (!lessened(text, matcher.start())) {
                        kinds.add(kind(matcher.group(1)));
                    }
                }
            }
        }
        kinds.remove(null);
        return kinds;
    }

    private static boolean lessened(String text, int at) {
        return LESSENED.matcher(text.substring(Math.max(0, at - 30), at)).find();
    }

    private static final Map<String, Kind> KINDS = Map.of("vật lý", Kind.PHYSICAL, "phép", Kind.MAGIC, "chuẩn",
            Kind.TRUE, "attack damage", Kind.PHYSICAL, "physical attack", Kind.PHYSICAL, "physical", Kind.PHYSICAL,
            "ability power", Kind.MAGIC, "magic attack", Kind.MAGIC, "magic", Kind.MAGIC, "magical", Kind.MAGIC);

    private static Kind kind(String name) {
        var key = name.toLowerCase(Locale.ROOT);
        return "true".equals(key) ? Kind.TRUE : KINDS.get(key);
    }

    private static String plain(String text) {
        if (text == null) {
            return "";
        }
        var stripped = MARKUP.matcher(Normalizer.normalize(text, Normalizer.Form.NFC)).replaceAll(" ");
        return SPACES.matcher(stripped).replaceAll(" ").strip();
    }
}
