package com.wikiaov.hero.internal.skilldemo.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * One situation a clip shows, such as an enemy standing on the edge of the area. It runs until the next one starts.
 *
 * @param at      where it starts, in seconds of the clip
 * @param moments what to notice in the picture
 * @param slow    where the picture is slowed down
 */
public record SkillDemoCase(
        @NotNull @PositiveOrZero @Digits(integer = 4, fraction = 2) BigDecimal at,
        @NotEmpty @Size(max = 10) List<@Valid @NotNull SkillDemoText> names,
        @NotNull @Size(max = 8) List<@Valid @NotNull Moment> moments,
        @NotNull @Size(max = 8) List<@Valid @NotNull Range> slow
) {

    /**
     * Something to notice, shown from one second to another.
     *
     * @param x where it is, in percent of the frame's width; left out together with {@code y} for a line of words
     *          that belongs to no spot
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Moment(
            @NotNull @PositiveOrZero @Digits(integer = 4, fraction = 2) BigDecimal at,
            @NotNull @PositiveOrZero @Digits(integer = 4, fraction = 2) BigDecimal until,
            @PositiveOrZero @DecimalMax("100") @Nullable BigDecimal x,
            @PositiveOrZero @DecimalMax("100") @Nullable BigDecimal y,
            @NotEmpty @Size(max = 10) List<@Valid @NotNull SkillDemoText> texts
    ) {
    }

    /** A stretch of the clip, in seconds. */
    public record Range(
            @NotNull @PositiveOrZero @Digits(integer = 4, fraction = 2) BigDecimal from,
            @NotNull @PositiveOrZero @Digits(integer = 4, fraction = 2) BigDecimal until
    ) {
    }
}
