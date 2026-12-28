package com.wikiaov.hero.internal.skilldemo.application;

import com.wikiaov.hero.internal.skilldemo.domain.SkillDemoCase;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Everything a demonstration shows and says.
 *
 * @param expectedVersion the version the editor read; left out for a clip the hero does not have yet
 * @param skillKey        the ability shown; left out for a combo of several
 * @param position        its place in the hero's film, from 0
 */
public record SaveSkillDemoCommand(
        @PositiveOrZero @Nullable Long expectedVersion,
        @Size(min = 1, max = 64) @Nullable String skillKey,
        @PositiveOrZero @Max(99) int position,
        @NotNull @DecimalMin("0.5") @DecimalMax("180") @Digits(integer = 4, fraction = 2) BigDecimal durationSeconds,
        @NotNull UUID videoAssetId,
        @NotNull UUID stillAssetId,
        @NotEmpty @Size(max = 12) List<@Valid @NotNull SkillDemoCase> cases
) {
}
