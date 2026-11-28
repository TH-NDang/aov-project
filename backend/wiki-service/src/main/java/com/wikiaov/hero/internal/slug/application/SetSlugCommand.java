package com.wikiaov.hero.internal.slug.application;

import jakarta.validation.constraints.NotNull;

/** The slug an editor makes current for a hero in one locale; its shape is checked by {@code CatalogSlugs}. */
public record SetSlugCommand(
        @NotNull String slug
) {
}
