package com.wikiaov.arcana.internal.domain;

import com.wikiaov.platform.CatalogText;
import com.wikiaov.platform.CatalogText.Stat;
import com.wikiaov.platform.CatalogText.Translation;
import java.util.Arrays;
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
        switch (color) {
            case "RED" -> {
                if (has(keys, "magic-attack")) {
                    return 1;
                }
                if (has(keys, "physical-attack")) {
                    return 3;
                }
                return has(keys, "attack-speed") ? 2 : 0;
            }
            case "PURPLE" -> {
                if (has(keys, "physical-lifesteal", "magic-lifesteal")) {
                    return 0;
                }
                return has(keys, "max-health") ? 1 : 2;
            }
            case "GREEN" -> {
                if (has(keys, "cooldown-reduction")) {
                    return 1;
                }
                return has(keys, "armor", "armor-penetration") ? 2 : 0;
            }
            default -> {
                return null;
            }
        }
    }

    private static boolean has(Set<String> keys, String... codes) {
        return Arrays.stream(codes).anyMatch(keys::contains);
    }
}
