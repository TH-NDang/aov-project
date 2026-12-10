package com.wikiaov.arcana.internal.domain;

import com.wikiaov.platform.CatalogText;
import com.wikiaov.platform.CatalogText.Stat;
import com.wikiaov.platform.CatalogText.Translation;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record ArcanaContent(
        UUID iconAssetId,
        String color,
        Integer tier,
        List<Stat> stats,
        List<Translation> translations,
        String notes
) {
    public ArcanaContent {
        translations = translations == null ? List.of() : List.copyOf(translations);
        stats = stats == null ? List.of() : List.copyOf(stats);
    }

    /** The gameplay fields alone, with numbers in comparable form, to tell a translation from a gameplay change. */
    public ArcanaContent mechanics() {
        return new ArcanaContent(iconAssetId, color, tier, CatalogText.comparable(stats), List.of(), null);
    }

    public ArcanaContent publicCopy(String locale) {
        return new ArcanaContent(iconAssetId, color, tier, stats,
                CatalogText.select(translations, locale), null);
    }

    public ArcanaContent withTranslations(List<Translation> copy) {
        return new ArcanaContent(iconAssetId, color, tier, stats, copy, notes);
    }

    /**
     * Where the symbol at the heart of this arcana's picture stands among its color's, in the game's order of its
     * kinds, so arcana that look alike sit together. The thirty kinds share ten pictures that differ only in the
     * pattern around the symbol: red crown, sigil, feather, sword; purple drop, heart, bolt; green sigil, feather,
     * sword. The stats decide rather than the stored picture, which can be the wrong one, by the same rule as
     * `arcana-symbols.ts` in the frontend. Null without a color or stats.
     */
    public Integer symbolOrder() {
        if (color == null || stats.isEmpty()) {
            return null;
        }
        Set<String> keys = stats.stream().map(Stat::key).collect(Collectors.toSet());
        return switch (color) {
            case "RED" -> keys.contains("magic-attack") ? 1
                    : keys.contains("physical-attack") ? 3
                    : keys.contains("attack-speed") ? 2
                    : 0;
            case "PURPLE" -> keys.contains("physical-lifesteal") || keys.contains("magic-lifesteal") ? 0
                    : keys.contains("max-health") ? 1
                    : 2;
            case "GREEN" -> keys.contains("cooldown-reduction") ? 1
                    : keys.contains("armor") || keys.contains("armor-penetration") ? 2
                    : 0;
            default -> null;
        };
    }
}
