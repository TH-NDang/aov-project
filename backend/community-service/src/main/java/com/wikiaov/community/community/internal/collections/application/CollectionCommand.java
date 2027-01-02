package com.wikiaov.community.community.internal.collections.application;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.jspecify.annotations.Nullable;

/**
 * What a member says about a collection of theirs: {@code open} shows it to everybody, otherwise it is for their eyes
 * only. {@code version} is needed when changing one.
 */
public record CollectionCommand(
        @Nullable Long version,
        @NotBlank @Size(max = MAX_TITLE) String title,
        @Nullable @Size(max = MAX_DESCRIPTION) String description,
        boolean open
) {
    public static final int MAX_TITLE = 80;
    public static final int MAX_DESCRIPTION = 500;
}
