package com.wikiaov.hero.internal.skilldemo.domain;

import com.wikiaov.platform.CatalogLocales;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The words of a demonstration in one language. The files hold none, so one file serves every language. */
public record SkillDemoText(
        @NotNull @Pattern(regexp = CatalogLocales.PATTERN) String locale,
        @NotBlank @Size(max = 120) String text
) {
}
