package com.wikiaov.hero.internal.change.application;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** What sentences of the recorded hero changes say in the locale of the path; sentences it does not name stay. */
public record HeroChangeTextsCommand(
        @NotEmpty @Size(max = MAX_TEXTS) List<@Valid @NotNull ChangeText> texts
) {
    public static final int MAX_TEXTS = 500;

    /**
     * @param source the Vietnamese sentence, word for word as the change set records it
     * @param text   its translation; blank or {@code null} removes the one there is
     */
    @Schema(name = "HeroChangeText")
    public record ChangeText(
            @NotBlank @Size(max = 20000) String source,
            @Nullable @Size(max = 20000) String text
    ) {
    }
}
