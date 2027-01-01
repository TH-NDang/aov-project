package com.wikiaov.hero.internal.domain;

import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.SkillValueFormula.Stat;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Puts the numbers of recorded skill changes into a hero's skill text: the rank-1 value and stat ratios of every
 * description, the matching row of the level table and the cooldown or cost the game shows (ADR-016, 2026-12-02
 * addendum). A change goes forward by writing its new value over its old one, and backward the other way round.
 *
 * <p>A number is only written where the old value is found exactly once, so an unclear place stays as it was and the
 * outcome says so. Changes told in words, such as a reworked effect, are never applied.
 */
public final class SkillTextRewriter {
    /** Where a change was written. */
    public enum Place {
        DESCRIPTION,
        LEVEL_TABLE,
        COOLDOWN,
        ENERGY_COST
    }

    /** What happened to one change. */
    public enum Status {
        /** Written in at least one place. */
        APPLIED,
        /** Both values put the same numbers where the skill shows them, so the text already holds the result. */
        UNCHANGED,
        /** The old value is in none of the places a skill shows numbers. */
        NOT_FOUND,
        /** The old value shows more than once, so the place to write could not be told. */
        AMBIGUOUS,
        /** The change is written in words this rewriter does not read. */
        NOT_READ,
        /** The hero has no skill of that key. */
        NO_SKILL
    }

    /** One recorded skill change, oriented: {@code from} is the value in the text now, {@code to} the one to write. */
    public record Line(
            UUID changeId,
            String skillKey,
            String fieldKey,
            String from,
            String to
    ) {
    }

    public record Outcome(
            Line line,
            Status status,
            Set<Place> places,
            Set<String> locales
    ) {
    }

    public record Result(
            List<Skill> skills,
            List<Outcome> outcomes
    ) {
        public boolean changed() {
            return outcomes.stream().anyMatch(outcome -> outcome.status() == Status.APPLIED);
        }
    }

    static final String SNAPSHOT = "SOURCE_SNAPSHOT";
    private static final String COLOR = "<color=#[0-9A-Fa-f]{6}>";
    private static final Pattern NUMBER = Pattern.compile("-?\\d+(?:\\.\\d+)?");
    /** The game's Chinese texts write full-width brackets. */
    private static final String OPEN = "[(（]";
    private static final String CLOSE = "[)）]";
    private static final Pattern RATIO_TAG = Pattern
            .compile(COLOR + OPEN + "\\+\\s*(\\d+(?:\\.\\d+)?)%\\s*([^)）<]*)" + CLOSE);

    private SkillTextRewriter() {
    }

    /** Applies the lines in order to a copy of the skills; the input stays untouched. */
    public static Result apply(List<Skill> skills, List<Line> lines) {
        Map<String, Skill> byKey = new LinkedHashMap<>();
        skills.forEach(skill -> byKey.put(skill.skillKey(), skill));
        List<Outcome> outcomes = new ArrayList<>();
        for (var line : lines) {
            var skill = byKey.get(line.skillKey());
            if (skill == null) {
                outcomes.add(new Outcome(line, Status.NO_SKILL, Set.of(), Set.of()));
                continue;
            }
            var from = SkillValueFormula.read(line.from());
            var to = SkillValueFormula.read(line.to());
            if (from.isEmpty() || to.isEmpty()) {
                outcomes.add(new Outcome(line, Status.NOT_READ, Set.of(), Set.of()));
                continue;
            }
            if (from.get().sameNumbers(to.get())) {
                outcomes.add(new Outcome(line, Status.UNCHANGED, Set.of(), Set.of()));
                continue;
            }
            var edit = new SkillEdit(skill, field(line.fieldKey()), from.get(), to.get());
            edit.run();
            byKey.put(skill.skillKey(), edit.result());
            outcomes.add(new Outcome(line, edit.status(), Set.copyOf(edit.places), Set.copyOf(edit.locales)));
        }
        return new Result(List.copyOf(byKey.values()), List.copyOf(outcomes));
    }

    /** The field a line names, without the skill prefix some lines carry ({@code skill_3.cooldownSeconds}). */
    private static String field(String fieldKey) {
        String key = fieldKey == null ? "" : fieldKey;
        return key.substring(key.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
    }

    /** Writes one change into one skill. */
    private static final class SkillEdit {
        private final Skill skill;
        private final String field;
        private final SkillValueFormula from;
        private final SkillValueFormula to;
        private final Set<Place> places = EnumSet.noneOf(Place.class);
        private final Set<String> locales = new LinkedHashSet<>();
        private boolean ambiguous;
        private boolean unchanged;
        private List<SkillTranslation> translations;
        private List<Effect> effects;

        SkillEdit(Skill skill, String field, SkillValueFormula from, SkillValueFormula to) {
            this.skill = skill;
            this.field = field;
            this.from = from;
            this.to = to;
            this.translations = skill.translations();
            this.effects = skill.effects();
        }

        void run() {
            boolean cooldown = field.contains("cooldown") && !field.contains("refund") && !field.contains("reduc");
            boolean energy = field.contains("energycost") || field.contains("manacost");
            effects = effects.stream().map(effect -> SNAPSHOT.equals(effect.effectType())
                    ? new Effect(effect.effectType(), snapshot(effect.metadata(), cooldown, energy))
                    : effect).toList();
            if (!cooldown && !energy) {
                translations = translations.stream().map(this::describe).toList();
            }
        }

        Skill result() {
            return new Skill(skill.skillKey(), skill.kind(), skill.formKey(), skill.displayOrder(),
                    skill.iconAssetId(), translations, effects, skill.stateIcons(), skill.variantKind());
        }

        Status status() {
            if (!places.isEmpty()) {
                return Status.APPLIED;
            }
            if (ambiguous) {
                return Status.AMBIGUOUS;
            }
            return unchanged ? Status.UNCHANGED : Status.NOT_FOUND;
        }

        private Map<String, Object> snapshot(Map<String, Object> metadata, boolean cooldown, boolean energy) {
            Map<String, Object> copy = new LinkedHashMap<>(metadata);
            if (cooldown) {
                shown(copy, "cooldown", Place.COOLDOWN);
            }
            if (energy) {
                shown(copy, "energyCost", Place.ENERGY_COST);
            }
            if (copy.get("levelTable") instanceof Map<?, ?> table) {
                copy.put("levelTable", table(table, cooldown, energy));
            }
            return copy;
        }

        /** The cooldown or cost the skill's header shows, with the number of its display text. */
        private void shown(Map<String, Object> metadata, String key, Place place) {
            if (!(metadata.get(key) instanceof Map<?, ?> value) || from.first() == null || to.first() == null) {
                return;
            }
            var number = decimal(value.get("value"));
            if (number.isEmpty() || !SkillValueFormula.same(number.get(), from.first())) {
                return;
            }
            // The header shows the first rank only, so a change of the growth alone leaves it as it is.
            if (SkillValueFormula.same(from.first(), to.first())) {
                unchanged = true;
                return;
            }
            Map<String, Object> next = new LinkedHashMap<>();
            value.forEach((k, v) -> next.put(String.valueOf(k), v));
            next.put("value", to.first().stripTrailingZeros().scale() <= 0
                    ? (Object) to.first().intValueExact()
                    : (Object) to.first().doubleValue());
            if (next.get("display") instanceof String display) {
                next.put("display", replaceNumber(display, from.first(), to.first()));
            }
            metadata.put(key, next);
            places.add(place);
        }

        @SuppressWarnings("unchecked")
        private Map<String, Object> table(Map<?, ?> table, boolean cooldown, boolean energy) {
            Map<String, Object> copy = new LinkedHashMap<>();
            table.forEach((k, v) -> copy.put(String.valueOf(k), v));
            if (!(copy.get("rows") instanceof List<?> rows) || rows.isEmpty()) {
                return copy;
            }
            int columns = copy.get("column_labels") instanceof List<?> labels && !labels.isEmpty()
                    ? labels.size()
                    : ((List<Object>) ((Map<String, Object>) rows.getFirst()).getOrDefault("display_values",
                            List.of())).size();
            var before = from.values(columns);
            var after = to.values(columns);
            if (before.isEmpty() || after.isEmpty()) {
                return copy;
            }

            List<Integer> matches = new ArrayList<>();
            for (int i = 0; i < rows.size(); i++) {
                if (rows.get(i) instanceof Map<?, ?> row && labelFits(String.valueOf(row.get("label")), cooldown,
                        energy) && row.get("display_values") instanceof List<?> shown
                        && equalNumbers(shown, before.get())) {
                    matches.add(i);
                }
            }
            if (matches.size() > 1) {
                ambiguous = true;
                return copy;
            }
            if (matches.isEmpty()) {
                return copy;
            }
            List<Object> next = new ArrayList<>(rows);
            var row = new LinkedHashMap<String, Object>();
            ((Map<?, ?>) rows.get(matches.getFirst())).forEach((k, v) -> row.put(String.valueOf(k), v));
            List<Object> shown = new ArrayList<>();
            var old = (List<?>) row.get("display_values");
            for (int i = 0; i < old.size(); i++) {
                shown.add(replaceNumber(String.valueOf(old.get(i)), before.get().get(i), after.get().get(i)));
            }
            row.put("display_values", shown);
            next.set(matches.getFirst(), row);
            copy.put("rows", next);
            places.add(Place.LEVEL_TABLE);
            return copy;
        }

        /** A cooldown or cost line only touches its own row; any other line never touches those rows. */
        private static boolean labelFits(String label, boolean cooldown, boolean energy) {
            String l = label.toLowerCase(Locale.ROOT);
            boolean cooldownRow = l.contains("hồi chiêu") || l.contains("cooldown") || l.contains("h.chiêu");
            boolean energyRow = l.contains("năng lượng") || l.contains("n.lượng") || l.contains("mana")
                    || l.contains("energy") || l.contains("cost");
            if (cooldown) {
                return cooldownRow;
            }
            if (energy) {
                return energyRow;
            }
            return !cooldownRow && !energyRow;
        }

        private static boolean equalNumbers(List<?> shown, List<BigDecimal> values) {
            if (shown.size() != values.size()) {
                return false;
            }
            for (int i = 0; i < shown.size(); i++) {
                Matcher m = NUMBER.matcher(String.valueOf(shown.get(i)));
                if (!m.find() || !SkillValueFormula.same(new BigDecimal(m.group()), values.get(i))) {
                    return false;
                }
            }
            return true;
        }

        /** One language's description, with the rank-1 value, its growth per hero level and its stat ratios. */
        private SkillTranslation describe(SkillTranslation text) {
            String d = text.description();
            if (d == null || d.isEmpty()) {
                return text;
            }
            Optional<String> next = from.first() != null && !from.ratios().isEmpty()
                    ? valueWithRatios(d)
                    : from.first() != null ? plainValue(d) : ratiosOnly(d);
            if (next.isEmpty() || next.get().equals(d)) {
                return text;
            }
            places.add(Place.DESCRIPTION);
            locales.add(text.locale());
            return new SkillTranslation(text.locale(), text.name(), next.get(), text.summary(), text.condition());
        }

        /**
         * A value followed by its ratios, such as the base 120 with a per-hero-level growth in brackets and a colored
         * physical attack ratio after it.
         */
        private Optional<String> valueWithRatios(String d) {
            if (to.first() == null) {
                return Optional.empty();
            }
            var pattern = Pattern.compile("(?<![\\w#.])(" + regex(from.first())
                    + ")(\\s*" + OPEN + "[^()（）<]{0,60}" + CLOSE + ")?(\\s*)(?=" + COLOR + OPEN + "\\+)");
            List<int[]> spans = new ArrayList<>();
            Matcher m = pattern.matcher(d);
            while (m.find()) {
                int ratioEnd = ratiosEnd(d, m.end());
                if (ratioEnd > 0 && ratiosMatch(d.substring(m.end(), ratioEnd), from)) {
                    spans.add(new int[] {m.start(), ratioEnd, m.start(1), m.end(1), m.start(2), m.end(2)});
                }
            }
            if (spans.size() != 1) {
                ambiguous |= spans.size() > 1;
                return Optional.empty();
            }
            var span = spans.getFirst();
            var ratios = rewriteRatios(d.substring(span[5] < 0 ? span[3] : span[5], span[1]));
            if (ratios.isEmpty()) {
                return Optional.empty();
            }
            String level = span[4] < 0 ? "" : perLevel(d.substring(span[4], span[5]));
            return Optional.of(d.substring(0, span[2]) + SkillValueFormula.format(to.first()) + level
                    + ratios.get() + d.substring(span[1]));
        }

        /** The end of the run of ratio tags that starts at {@code start}, or -1 when none starts there. */
        private static int ratiosEnd(String d, int start) {
            int end = -1;
            int at = start;
            Matcher tag = RATIO_TAG.matcher(d);
            while (true) {
                int skip = at;
                while (skip < d.length() && Character.isWhitespace(d.charAt(skip))) {
                    skip++;
                }
                if (!tag.find(skip) || tag.start() != skip) {
                    return end;
                }
                int close = d.indexOf("</color>", tag.end());
                if (close < 0) {
                    return end;
                }
                end = close + "</color>".length();
                at = end;
            }
        }

        /** Whether the ratio tags show exactly the stats and percents of a value. */
        private static boolean ratiosMatch(String tags, SkillValueFormula value) {
            Map<Stat, BigDecimal> shown = new LinkedHashMap<>();
            Matcher m = RATIO_TAG.matcher(tags);
            while (m.find()) {
                var stat = Stat.read(m.group(2));
                if (stat.isEmpty()) {
                    return false;
                }
                shown.put(stat.get(), new BigDecimal(m.group(1)));
            }
            if (!shown.keySet().equals(value.ratios().keySet())) {
                return false;
            }
            return value.ratios().entrySet().stream().allMatch(e -> SkillValueFormula
                    .same(shown.get(e.getKey()), SkillValueFormula.percent(e.getValue())));
        }

        /** The ratio tags with the new percents; empty when the new value grows with other stats. */
        private Optional<String> rewriteRatios(String tags) {
            if (!to.ratios().keySet().equals(from.ratios().keySet())) {
                return Optional.empty();
            }
            StringBuilder out = new StringBuilder();
            Matcher m = RATIO_TAG.matcher(tags);
            while (m.find()) {
                var stat = Stat.read(m.group(2)).orElseThrow();
                String percent = SkillValueFormula.format(SkillValueFormula.percent(to.ratios().get(stat)));
                m.appendReplacement(out, Matcher.quoteReplacement(
                        tags.substring(m.start(), m.start(1)) + percent + tags.substring(m.end(1), m.end())));
            }
            m.appendTail(out);
            return Optional.of(out.toString());
        }

        /** The growth per hero level written in brackets after the value, such as "+30 per hero level". */
        private String perLevel(String brackets) {
            if (from.perHeroLevel() == null || to.perHeroLevel() == null) {
                return brackets;
            }
            return replaceNumber(brackets, from.perHeroLevel(), to.perHeroLevel());
        }

        /** A value without ratios, such as half a second or {@code 30%}, found exactly once. */
        private Optional<String> plainValue(String d) {
            if (to.first() == null
                    || !from.ratios().isEmpty() && !to.ratios().keySet().equals(from.ratios().keySet())) {
                return Optional.empty();
            }
            String suffix = "%".equals(from.unit()) ? "%" : "(?![\\w.%])";
            var pattern = Pattern.compile("(?<![\\w#.+])" + regex(from.first()) + suffix);
            Matcher m = pattern.matcher(d);
            int count = 0;
            int start = -1;
            int end = -1;
            while (m.find()) {
                count++;
                start = m.start();
                end = m.end();
            }
            if (count != 1) {
                ambiguous |= count > 1;
                return Optional.empty();
            }
            String replaced = SkillValueFormula.format(to.first()) + ("%".equals(from.unit()) ? "%" : "");
            return Optional.of(d.substring(0, start) + replaced + d.substring(end));
        }

        /** A value that is only a ratio, such as {@code 1.5*physicalAttack}: its one tag. */
        private Optional<String> ratiosOnly(String d) {
            if (to.first() != null || !to.ratios().keySet().equals(from.ratios().keySet())
                    || from.ratios().size() != 1) {
                return Optional.empty();
            }
            var stat = from.ratios().keySet().iterator().next();
            Matcher m = RATIO_TAG.matcher(d);
            int count = 0;
            int start = -1;
            int end = -1;
            while (m.find()) {
                if (Stat.read(m.group(2)).orElse(null) == stat && SkillValueFormula
                        .same(new BigDecimal(m.group(1)), SkillValueFormula.percent(from.ratios().get(stat)))) {
                    count++;
                    start = m.start(1);
                    end = m.end(1);
                }
            }
            if (count != 1) {
                ambiguous |= count > 1;
                return Optional.empty();
            }
            return Optional.of(d.substring(0, start)
                    + SkillValueFormula.format(SkillValueFormula.percent(to.ratios().get(stat))) + d.substring(end));
        }
    }

    /** Replaces the first number of a short text equal to {@code from}, keeping the rest. */
    static String replaceNumber(String text, BigDecimal from, BigDecimal to) {
        Matcher m = NUMBER.matcher(text);
        while (m.find()) {
            if (SkillValueFormula.same(new BigDecimal(m.group()), from)) {
                return text.substring(0, m.start()) + SkillValueFormula.format(to) + text.substring(m.end());
            }
        }
        return text;
    }

    private static String regex(BigDecimal value) {
        return Pattern.quote(SkillValueFormula.format(value));
    }

    private static Optional<BigDecimal> decimal(Object value) {
        if (value instanceof Number number) {
            return Optional.of(new BigDecimal(number.toString()));
        }
        if (value instanceof String text && NUMBER.matcher(text.strip()).matches()) {
            return Optional.of(new BigDecimal(text.strip()));
        }
        return Optional.empty();
    }
}
