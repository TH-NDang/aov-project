package com.wikiaov.hero.internal.traits.domain;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Where each hero stands among the heroes that have a trait (ADR-039). Editors give a tier from 1 to 5; heroes with
 * the same tier are ordered by what their kits say, and the same reading suggests a tier where an editor has not given
 * one. Only heroes with a tier get a rank, so a reader never sees a place the machine made up alone.
 */
public final class TraitLadder {
    public static final int TIERS = 5;

    /** Traits whose detail line names how long the control lasts, such as "stun 0.75 seconds". */
    private static final Set<TraitCode> CONTROL = EnumSet.of(TraitCode.HARD_CC, TraitCode.DISPLACE,
            TraitCode.SILENCE);
    private static final Pattern SECONDS = Pattern.compile("(\\d+(?:[.,]\\d+)?)\\s*(?:giây|seconds?|s)(?![\\p{L}])",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    /** Strongest first by what the kit says: more skills, always on, longer control, then a shorter cooldown. */
    static final Comparator<Kit> KIT_ORDER = Comparator.comparingInt(Kit::skills).reversed()
            .thenComparing(Kit::passive, Comparator.reverseOrder())
            .thenComparing(Kit::control, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(Kit::cooldown, Comparator.nullsLast(Comparator.naturalOrder()));

    private TraitLadder() {
    }

    /**
     * What a hero's kit says about one trait.
     *
     * @param skills   how many skills give the trait
     * @param passive  whether one of them is a passive, which is always on
     * @param control  the longest control the detail line names, in seconds, for control traits
     * @param cooldown the shortest level 1 cooldown of the active skills that give it, in seconds
     */
    public record Kit(
            int skills,
            boolean passive,
            BigDecimal control,
            BigDecimal cooldown
    ) {
    }

    /** One hero with a trait: its kit and the tier an editor gave, {@code null} when none. */
    public record Entry(
            UUID heroId,
            String heroCode,
            Kit kit,
            Integer tier
    ) {
    }

    /**
     * A hero's place on the ladder.
     *
     * @param rank      1 is the strongest, equal heroes share a rank; {@code null} until an editor gives a tier
     * @param suggested the tier the kit alone suggests, from where the kit stands among every hero with the trait
     */
    public record Standing(
            Entry entry,
            Integer rank,
            int suggested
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

    /** The heroes of one trait, ranked first by rank, then the unranked by what their kits say, then by code. */
    public static List<Standing> rank(List<Entry> entries) {
        var byKit = entries.stream()
                .sorted(Comparator.comparing(Entry::kit, KIT_ORDER).thenComparing(Entry::heroCode)).toList();
        var byTier = byKit.stream().filter(entry -> entry.tier() != null)
                .sorted(Comparator.comparing(Entry::tier, Comparator.reverseOrder())
                        .thenComparing(Entry::kit, KIT_ORDER).thenComparing(Entry::heroCode))
                .toList();

        List<Standing> result = new ArrayList<>();
        for (int n = 0; n < byTier.size(); n++) {
            var entry = byTier.get(n);
            int rank = n + 1;
            if (n > 0 && sameTier(byTier.get(n - 1), entry)) {
                rank = result.get(n - 1).rank();
            }
            result.add(new Standing(entry, rank, suggested(byKit, entry)));
        }
        byKit.stream().filter(entry -> entry.tier() == null)
                .forEach(entry -> result.add(new Standing(entry, null, suggested(byKit, entry))));
        return result;
    }

    private static boolean sameTier(Entry previous, Entry entry) {
        return Objects.equals(previous.tier(), entry.tier()) && KIT_ORDER.compare(previous.kit(), entry.kit()) == 0;
    }

    /** Five equal bands of the kit order; heroes whose kits read the same share the band of the first of them. */
    private static int suggested(List<Entry> byKit, Entry entry) {
        int place = 0;
        while (KIT_ORDER.compare(byKit.get(place).kit(), entry.kit()) != 0) {
            place++;
        }
        return TIERS - place * TIERS / byKit.size();
    }
}
