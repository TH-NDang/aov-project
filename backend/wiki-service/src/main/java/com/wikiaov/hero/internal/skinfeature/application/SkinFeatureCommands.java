package com.wikiaov.hero.internal.skinfeature.application;

import com.wikiaov.hero.internal.skinfeature.domain.SkinFeatureKind;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** What editors send to record the lines of a skin's detail panel (ADR-064). */
public final class SkinFeatureCommands {
    private SkinFeatureCommands() {
    }

    /**
     * Every line of one skin's panel, in the game's order, replacing what was recorded.
     *
     * @param lines           the lines; empty for a skin the game shows without a panel, which is a record of its own
     * @param almostNone      whether the Wiki says the skin has almost no effects above its lines; absent keeps what
     *                        was recorded
     * @param expectedVersion the version read before a correction; absent for a skin with nothing recorded yet
     */
    public record SaveFeaturesCommand(
            @NotNull @Size(max = SkinFeatures.MAX_LINES) List<@Valid @NotNull LineInput> lines,
            @Nullable Boolean almostNone,
            @Nullable Long expectedVersion
    ) {
    }

    /**
     * One line of a panel.
     *
     * @param kind           the glyph in front of it; absent for a heading the game writes without a glyph
     * @param text           the game's words for it
     * @param translatedFrom the words another market's game shows, when the Wiki translated the line itself; absent for
     *                       the game's own words
     */
    public record LineInput(
            @Nullable SkinFeatureKind kind,
            @NotBlank @Size(max = SkinFeatures.MAX_TEXT) String text,
            @Nullable @Size(max = SkinFeatures.MAX_TEXT) String translatedFrom
    ) {
    }

    /**
     * The panels of many skins of one market at once, as read from screenshots of the game.
     *
     * @param replace whether a list already recorded is rewritten; otherwise it is kept and counted as skipped
     */
    public record ImportFeaturesCommand(
            boolean replace,
            @NotEmpty @Size(max = SkinFeatures.MAX_IMPORT) List<@Valid @NotNull ImportedFeatures> skins
    ) {
    }

    /**
     * The lines read for one skin; none when the game shows it without a panel.
     *
     * @param almostNone whether the Wiki says the skin has almost no effects above its lines; absent keeps what was
     *                   recorded
     */
    public record ImportedFeatures(
            @NotNull UUID heroId,
            @NotBlank @Size(max = 64) String skinKey,
            @NotNull @Size(max = SkinFeatures.MAX_LINES) List<@Valid @NotNull LineInput> lines,
            @Nullable Boolean almostNone
    ) {
    }
}
