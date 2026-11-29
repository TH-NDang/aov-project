package com.wikiaov.terminology.internal.slug.application;

import jakarta.validation.constraints.NotNull;

/** The slug an editor makes current for a glossary term in one locale; its shape is checked by {@code CatalogSlugs}. */
public record SetSlugCommand(
        @NotNull String slug
) {
}
