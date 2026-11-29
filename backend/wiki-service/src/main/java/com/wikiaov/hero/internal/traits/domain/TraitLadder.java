package com.wikiaov.hero.internal.traits.domain;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Where each hero stands among the heroes that have a trait (ADR-040). An editor orders the heroes of each trait by
 * hand; a hero without a place has no rank, so a reader never sees a place the machine made up. What the kits say
 * only lines up the heroes still waiting for a place, so an editor starts from a sensible order.
 */
public final class TraitLadder {
    /** Traits whose detail line names how long the control lasts, such as "stun 0.75 seconds". */
    private static final Set<TraitCode> CONTROL = EnumSet.of(TraitCode.HARD_CC, TraitCode.SUPPRESS,
            TraitCode.DISPLACE, TraitCode.SILENCE);
    private static final Pattern SECONDS = Pattern.compile("(\\d+(?:[.,]\\d+)?)\\s*(?:giây|seconds?|s)(?![\\p{L}])",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    /** Strongest first by what the kit says: more skills, always on, longer control, then a shorter cooldown. */
    static final Comparator<Kit> KIT_ORDER = Comparator.comparingInt(Kit::count).reversed()
            .thenComparing(Kit::passive, Comparator.reverseOrder())
            .thenComparing(Kit::control, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(Kit::cooldown, Comparator.nullsLast(Comparator.naturalOrder()));

    private TraitLadder() {
    }

    /**
     * What a hero's kit says about one trait.
     *
     * @param skills   the skills that give the trait
     * @param control  the longest control the detail line names, in seconds, for control traits
     * @param cooldown the shortest level 1 cooldown of the active skills that give it, in seconds
     */
    public record Kit(
            List<TraitSkill> skills,
            BigDecimal control,
            BigDecimal cooldown
    ) {
        public Kit {
            skills = List.copyOf(skills);
        }

        /** How many skills give the trait. */
        public int count() {
            return skills.size();
        }

        /** Whether one of them is a passive, which is always on. */
        public boolean passive() {
            return skills.stream().anyMatch(TraitSkill::passive);
        }
    }

    /**
     * A skill that gives a trait.
     *
     * @param slot where it sits in the kit as the game numbers it, 0 the passive; {@code null} when unknown
     * @param name its name in Vietnamese, or in its first language; {@code null} where names are not read
     */
    public record TraitSkill(
            String key,
            boolean passive,
            Integer slot,
            String name
    ) {
    }

    /** One hero with a trait: its kit and the place an editor gave it, {@code null} when none. */
    public record Entry(
            UUID heroId,
            String heroCode,
            Kit kit,
            Integer position
    ) {
    }

    /**
     * A hero's place on the ladder.
     *
     * @param rank 1 is the strongest, counted over the heroes that show the trait and have a place; {@code null}
     *             until an editor places the hero
     */
    public record Standing(
            Entry entry,
            Integer rank
    ) {
    }

    /** The longest control a detail line names, in seconds; {@code null} for other traits or when none is named. */
    public static BigDecimal control(TraitCode code, String detail) {
        if (!CONTROL.contains(code) || detail == null) {
            return null;
        }
        BigDecimal longest = null;
        var matcher = SECONDS.matcher(detail);
        while (matcher.find()) {
            var seconds = new BigDecimal(matcher.group(1).replace(',', '.'));
            longest = longest == null || seconds.compareTo(longest) > 0 ? seconds : longest;
        }
        return longest;
    }

    /**
     * The heroes of one trait: those with a place in the editor's order, ranked from 1 without gaps, then the others by
     * what their kits say, then by code.
     */
    public static List<Standing> rank(List<Entry> entries) {
        List<Standing> result = new ArrayList<>();
        entries.stream().filter(entry -> entry.position() != null)
                .sorted(Comparator.comparing(Entry::position).thenComparing(Entry::heroCode))
                .forEach(entry -> result.add(new Standing(entry, result.size() + 1)));
        entries.stream().filter(entry -> entry.position() == null)
                .sorted(Comparator.comparing(Entry::kit, KIT_ORDER).thenComparing(Entry::heroCode))
                .forEach(entry -> result.add(new Standing(entry, null)));
        return result;
    }
}
