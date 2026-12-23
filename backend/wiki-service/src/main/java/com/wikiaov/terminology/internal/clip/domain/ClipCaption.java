package com.wikiaov.terminology.internal.clip.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.platform.CatalogLocales;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The words beside a clip in one language.
 *
 * @param sides one for a clip with a single picture, two for a clip that compares: the left picture, then the right
 */
public record ClipCaption(
        @NotBlank @Pattern(regexp = CatalogLocales.PATTERN) String locale,
        @NotEmpty @Size(max = 2) List<@Valid @NotNull Side> sides
) {

    /**
     * What one picture shows.
     *
     * @param title  what sets this picture apart, such as "No items"
     * @param detail who or what is in it, such as the items carried
     * @param value  what came out of it, usually a number
     * @param unit   what the value counts
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Side(
            @NotBlank @Size(max = 80) String title,
            @Size(max = 120) @Nullable String detail,
            @NotBlank @Size(max = 40) String value,
            @Size(max = 80) @Nullable String unit
    ) {
    }
}
