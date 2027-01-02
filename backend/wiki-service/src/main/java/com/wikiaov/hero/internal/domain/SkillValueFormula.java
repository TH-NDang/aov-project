package com.wikiaov.hero.internal.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A skill value as a patch-note line records it, read into the numbers the game's own text shows: the value at the
 * first skill rank, how it grows with the rank, a growth per hero level and the stat ratios (ADR-016, 2026-12-02
 * addendum). Lines written in other words are not read, and the caller leaves the text they describe to an editor.
 *
 * <p>Read forms: {@code 360 + 16*(rank-1) + 1.0*physicalAttack}, {@code 40 - 5*(rank-1)},
 * the same in the Vietnamese notes' words (per skill rank, per hero level, magic or physical attack ratio),
 * {@code 150–275} with a ratio (first to last rank), {@code 20%/22%/24%} (every rank), {@code 0.75}, {@code 80%}
 * and {@code 4m}.
 *
 * @param first        the value at the first rank, or {@code null} when the line only gives ratios
 * @param step         growth per skill rank, or {@code null}
 * @param last         the value at the last rank of a range, or {@code null}
 * @param ranks        the value of every rank when the line lists them, else empty
 * @param perHeroLevel growth per hero level, or {@code null}
 * @param ratios       stat ratios, 1.0 being the game's 100%
 * @param unit         {@code %}, {@code s}, {@code m} or empty
 */
public record SkillValueFormula(
        BigDecimal first,
        BigDecimal step,
        BigDecimal last,
        List<BigDecimal> ranks,
        BigDecimal perHeroLevel,
        Map<Stat, BigDecimal> ratios,
        String unit
) {
    /** A stat a skill value grows with; the game shows each ratio as {@code (+N% Stat)}. */
    public enum Stat {
        PHYSICAL_ATTACK,
        BONUS_PHYSICAL_ATTACK,
        MAGIC_ATTACK,
        BONUS_MAGIC_ATTACK,
        MAX_HEALTH,
        BONUS_HEALTH;

        /** Reads a stat from the patch notes' code or words, or the game's label in any language of the Wiki. */
        static Optional<Stat> read(String words) {
            String w = words.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
            return Optional.ofNullable(switch (w) {
                case "physicalattack", "công vật lý", "attack damage", "物理攻擊", "物理加成", "พลังโจมตี", "ad" ->
                    PHYSICAL_ATTACK;
                case "bonusphysicalattack", "công vật lý cộng thêm", "công vật lý thêm", "bonus attack damage",
                        "額外物理攻擊", "額外物理加成", "พลังโจมตีเพิ่มเติม", "ad โบนัส", "attack damage tambahan" ->
                    BONUS_PHYSICAL_ATTACK;
                case "magicattack", "công phép", "ability power", "魔法攻擊", "魔法加成", "พลังเวท", "ap", "magic power" ->
                    MAGIC_ATTACK;
                case "bonusmagicattack", "công phép thêm", "công phép cộng thêm", "bonus ability power",
                        "額外魔法攻擊", "額外魔法加成", "พลังเวทเพิ่มเติม", "ap โบนัส", "ability power tambahan",
                        "magic power tambahan" ->
                    BONUS_MAGIC_ATTACK;
                case "maxhealth", "máu tối đa", "max hp", "最大生命", "hp สูงสุด" -> MAX_HEALTH;
                case "bonushealth", "máu cộng thêm", "máu thêm", "máu tối đa thêm", "bonus hp", "bonus max hp",
                        "額外生命", "額外最大生命", "hp เพิ่มเติม", "hp สูงสุดเพิ่มเติม", "hp โบนัส", "hp tambahan",
                        "max hp tambahan" ->
                    BONUS_HEALTH;
                default -> null;
            });
        }
    }

    private static final String NUM = "(-?\\d+(?:\\.\\d+)?)";
    private static final Pattern NUMBER = Pattern.compile(NUM + "\\s*(%|s|m|giây)?");
    private static final Pattern RANGE = Pattern.compile("^" + NUM + "(%|s|m)?\\s*–\\s*" + NUM + "(%|s|m)?(?=$|\\s)");
    private static final Pattern LIST = Pattern
            .compile("^((?:-?\\d+(?:\\.\\d+)?(?:%|s|m)?/){2,}-?\\d+(?:\\.\\d+)?(?:%|s|m)?)");
    private static final Pattern RANK_STEP = Pattern
            .compile(NUM + "\\s*(?:\\*\\s*\\(rank\\s*-\\s*1\\)|/\\s*cấp chiêu)");
    private static final Pattern LEVEL_STEP = Pattern.compile(NUM + "\\s*(?:\\*\\s*heroLevel|/\\s*cấp(?: tướng)?)");
    private static final Pattern CODE_RATIO = Pattern.compile(NUM + "\\s*\\*\\s*([a-zA-Z]+)");
    private static final Pattern WORD_RATIO = Pattern.compile(NUM + "(%?)\\s+([^\\d+]+)");
    private static final Pattern PARENTHESISED_RATIO = Pattern.compile("\\(\\+\\s*(-?\\d+(?:\\.\\d+)?%?\\s+[^()]+)\\)");
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    public SkillValueFormula {
        ranks = ranks == null ? List.of() : List.copyOf(ranks);
        var copy = new EnumMap<Stat, BigDecimal>(Stat.class);
        if (ratios != null) {
            copy.putAll(ratios);
        }
        ratios = Collections.unmodifiableMap(copy);
        unit = unit == null ? "" : unit;
    }

    /** Reads a recorded value, or answers empty when it is written in words this reader does not know. */
    public static Optional<SkillValueFormula> read(String text) {
        if (text == null || text.isBlank()) {
            return Optional.empty();
        }
        String s = text.strip().replace('×', '*').replaceAll("\\s+", " ");
        s = s.replaceAll("\\s*\\(theo cấp chiêu\\)$", "");
        s = PARENTHESISED_RATIO.matcher(s).replaceAll("+ $1");
        s = s.replaceAll("\\(\\+\\s*(-?\\d+(?:\\.\\d+)?\\s*/\\s*cấp(?: chiêu| tướng)?)\\)", "+ $1").strip();

        Matcher range = RANGE.matcher(s);
        if (range.find()) {
            var rest = terms(s.substring(range.end()));
            String unit = range.group(2) != null ? range.group(2) : range.group(4);
            return rest.map(r -> new SkillValueFormula(decimal(range.group(1)), null, decimal(range.group(3)),
                    List.of(), r.perHeroLevel, r.ratios, unit));
        }
        Matcher list = LIST.matcher(s);
        if (list.find()) {
            List<BigDecimal> values = new ArrayList<>();
            for (String part : list.group(1).split("/")) {
                values.add(decimal(part.replaceAll("[%sm]$", "")));
            }
            var rest = terms(s.substring(list.end()));
            String unit = list.group(1).contains("%") ? "%" : "";
            return rest.map(r -> new SkillValueFormula(values.getFirst(), null, null, values, r.perHeroLevel,
                    r.ratios, unit));
        }
        return terms(s).filter(r -> r.first != null || !r.ratios.isEmpty())
                .map(r -> new SkillValueFormula(r.first, r.step, null, List.of(), r.perHeroLevel, r.ratios, r.unit));
    }

    /** The value at every rank, when the line says how it grows; a value without growth is the same at every rank. */
    public Optional<List<BigDecimal>> values(int count) {
        if (count < 1) {
            return Optional.empty();
        }
        if (!ranks.isEmpty()) {
            return ranks.size() == count ? Optional.of(ranks) : Optional.empty();
        }
        if (first == null) {
            return Optional.empty();
        }
        List<BigDecimal> values = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            if (last != null) {
                values.add(count == 1
                        ? first
                        : first.add(last.subtract(first).multiply(BigDecimal.valueOf(i))
                                .divide(BigDecimal.valueOf(count - 1L), new MathContext(12)))
                                .setScale(2, RoundingMode.HALF_UP));
            } else {
                values.add(step == null ? first : first.add(step.multiply(BigDecimal.valueOf(i))));
            }
        }
        return Optional.of(values);
    }

    /** The ratio of a stat as the game writes it, {@code 0.35} becoming {@code 35}. */
    public static BigDecimal percent(BigDecimal ratio) {
        return ratio.multiply(HUNDRED);
    }

    /** A number as the game writes it: no trailing zeros and no exponent. */
    public static String format(BigDecimal value) {
        var plain = value.stripTrailingZeros();
        return (plain.scale() < 0 ? plain.setScale(0) : plain).toPlainString();
    }

    /** Whether two values are the same number as text would show it, allowing a rounded last digit. */
    public static boolean same(BigDecimal a, BigDecimal b) {
        if (a == null || b == null) {
            return a == b;
        }
        var tolerance = b.abs().multiply(new BigDecimal("0.004")).max(new BigDecimal("0.011"));
        return a.subtract(b).abs().compareTo(tolerance) <= 0;
    }

    /** Whether the two values put the same numbers into text. */
    public boolean sameNumbers(SkillValueFormula other) {
        return same(first, other.first) && same(step == null ? BigDecimal.ZERO : step,
                other.step == null ? BigDecimal.ZERO : other.step)
                && same(last, other.last) && ranks.size() == other.ranks.size()
                && same(perHeroLevel == null ? BigDecimal.ZERO : perHeroLevel,
                        other.perHeroLevel == null ? BigDecimal.ZERO : other.perHeroLevel)
                && ratios.keySet().equals(other.ratios.keySet())
                && ratios.entrySet().stream().allMatch(e -> same(e.getValue(), other.ratios.get(e.getKey())))
                && java.util.stream.IntStream.range(0, ranks.size())
                        .allMatch(i -> same(ranks.get(i), other.ranks.get(i)));
    }

    private static BigDecimal decimal(String text) {
        return new BigDecimal(text.strip());
    }

    /** The terms after a range or list, or a whole value: a number, its growth and the stat ratios. */
    private static Optional<Terms> terms(String text) {
        var result = new Terms();
        String s = text.strip();
        if (s.isEmpty()) {
            return Optional.of(result);
        }
        if (s.startsWith("+ ")) {
            s = s.substring(2);
        }
        // A step written "40 - 5*(rank-1)" lowers the value with each rank.
        String[] parts = s.split("\\s\\+\\s|\\s(?=-\\s*\\d+(?:\\.\\d+)?\\s*(?:\\*\\s*\\(rank|/\\s*cấp))");
        for (int i = 0; i < parts.length; i++) {
            String term = parts[i].strip();
            boolean negative = term.startsWith("- ");
            if (negative) {
                term = term.substring(2).strip();
            }
            Matcher m = NUMBER.matcher(term);
            if (i == 0 && m.matches()) {
                result.first = decimal(m.group(1));
                result.unit = unit(m.group(2));
                continue;
            }
            m = RANK_STEP.matcher(term);
            if (m.matches() && result.step == null) {
                result.step = negative ? decimal(m.group(1)).negate() : decimal(m.group(1));
                continue;
            }
            m = LEVEL_STEP.matcher(term);
            if (m.matches() && result.perHeroLevel == null) {
                result.perHeroLevel = decimal(m.group(1));
                continue;
            }
            m = CODE_RATIO.matcher(term);
            if (m.matches()) {
                var stat = Stat.read(m.group(2));
                if (stat.isEmpty() || result.ratios.containsKey(stat.get())) {
                    return Optional.empty();
                }
                result.ratios.put(stat.get(), decimal(m.group(1)));
                continue;
            }
            m = WORD_RATIO.matcher(term);
            if (m.matches()) {
                var stat = Stat.read(m.group(3));
                if (stat.isEmpty() || result.ratios.containsKey(stat.get())) {
                    return Optional.empty();
                }
                var value = decimal(m.group(1));
                result.ratios.put(stat.get(), m.group(2).isEmpty() ? value : value.divide(HUNDRED));
                continue;
            }
            return Optional.empty();
        }
        return Optional.of(result);
    }

    private static String unit(String text) {
        if (text == null) {
            return "";
        }
        return "giây".equals(text) ? "s" : text;
    }

    private static final class Terms {
        BigDecimal first;
        BigDecimal step;
        BigDecimal perHeroLevel;
        String unit = "";
        final Map<Stat, BigDecimal> ratios = new EnumMap<>(Stat.class);
    }
}
