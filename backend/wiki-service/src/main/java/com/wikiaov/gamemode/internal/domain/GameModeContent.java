package com.wikiaov.gamemode.internal.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Editorial content of one game mode revision, stored as JSON. Its texts are Vietnamese; {@code translations} holds them in
 * the other languages.
 *
 * @param group        {@code PVP} or {@code ENTERTAINMENT}
 * @param playersLabel team format as shown to readers, e.g. {@code 5v5} or eight players
 * @param guideKind    {@code NONE} or {@code AUTO_CHESS}; a detailed guide exists only for the matching kind
 */
public record GameModeContent(
        @ReaderText String name,
        String group,
        @ReaderText String summary,
        @ReaderText String playersLabel,
        Duration duration,
        Availability availability,
        UUID artAssetId,
        String guideKind,
        List<RuleSection> rules,
        List<ModeHero> heroes,
        List<SpecialItem> specialItems,
        List<Source> sources,
        @JsonInclude(JsonInclude.Include.NON_EMPTY) Map<String, Map<String, String>> translations
) implements TranslatedContent<GameModeContent> {

    public GameModeContent {
        rules = rules == null ? List.of() : List.copyOf(rules);
        heroes = heroes == null ? List.of() : List.copyOf(heroes);
        specialItems = specialItems == null ? List.of() : List.copyOf(specialItems);
        sources = sources == null ? List.of() : List.copyOf(sources);
        guideKind = guideKind == null ? "NONE" : guideKind;
        translations = translations == null ? Map.of() : Map.copyOf(translations);
    }

    @Override
    public GameModeContent withTranslations(Map<String, Map<String, String>> replacement) {
        return new GameModeContent(name, group, summary, playersLabel, duration, availability, artAssetId, guideKind,
                rules, heroes, specialItems, sources, replacement);
    }

    @Override
    public @Nullable String leadText() {
        return summary == null || summary.isBlank() ? name : summary;
    }

    /** The initial content of a new mode: only what the editor typed when creating it. */
    public static GameModeContent initial(String name, String group) {
        return new GameModeContent(name, group, null, null, null,
                new Availability("UNKNOWN", null, null, null, null, null), null, "NONE", List.of(), List.of(),
                List.of(), List.of(), Map.of());
    }

    /** Typical match length in minutes. */
    public record Duration(
            Integer minMinutes,
            Integer maxMinutes
    ) {
    }

    /**
     * Whether the game offers the mode, as observed. {@code gameLabel} is the text shown in the game; dates are only
     * stored when known and are never derived from a relative label such as "open for 14 hours". Only editors see it, so
     * it is not translated.
     */
    public record Availability(
            String status,
            String gameLabel,
            LocalDate startsOn,
            LocalDate endsOn,
            LocalDate observedOn,
            String note
    ) {
    }

    /**
     * A rule paragraph. Lines starting with "- " are rendered as bullet points.
     *
     * @param imageAssetId the picture the game explains this rule with, null when it has none
     */
    public record RuleSection(
            @ReaderText String group,
            @ReaderText String title,
            @ReaderText String body,
            UUID imageAssetId
    ) {
    }

    /**
     * A hero that matters for this mode; {@code heroCode} links to the hero catalog when set. {@code group} is the side
     * or list the mode puts the hero in, null when the mode has one list. The catalog has the hero's name in every
     * language, so {@code name} is not translated.
     */
    public record ModeHero(
            String heroCode,
            String name,
            @ReaderText String note,
            @ReaderText String group
    ) {
    }

    /**
     * An entry that exists only in this mode: an item, an enchantment card, an ability.
     *
     * @param section the list the entry belongs to as the game names it, null for the mode's plain items
     * @param group   the game's own group inside the list, null when the list has none
     * @param tier    {@code BASIC}, {@code INTERMEDIATE} or {@code ADVANCED}, null when the list has no tiers
     */
    public record SpecialItem(
            @ReaderText String name,
            @ReaderText String description,
            UUID iconAssetId,
            @ReaderText String section,
            @ReaderText String group,
            String tier
    ) {
    }

    /** Where the information was observed. */
    public record Source(
            @ReaderText String label,
            String url,
            LocalDate observedOn
    ) {
    }
}
