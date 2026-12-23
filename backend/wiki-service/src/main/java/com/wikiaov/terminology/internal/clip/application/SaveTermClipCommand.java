package com.wikiaov.terminology.internal.clip.application;

import com.wikiaov.terminology.internal.clip.domain.ClipCaption;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Everything the clip of a term shows and says.
 *
 * @param expectedVersion the version the editor read; left out for a term without a clip
 * @param speed           how fast the clip runs against the game: 1 as played, 4 for four times faster
 */
public record SaveTermClipCommand(
        @PositiveOrZero @Nullable Long expectedVersion,
        @NotNull UUID videoAssetId,
        @NotNull UUID stillAssetId,
        @NotNull @DecimalMin("0.1") @DecimalMax("20") @Digits(integer = 2, fraction = 2) BigDecimal speed,
        @NotEmpty @Size(max = 10) List<@Valid @NotNull ClipCaption> captions
) {
}
