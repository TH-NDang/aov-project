package com.wikiaov.build;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * One record a build may refer to. {@code color}, {@code tier} and {@code symbolOrder} are set for arcana,
 * {@code branchCode} and {@code tier} for enchantments, read from the latest published revision. An arcana's
 * {@code symbolOrder} is the place of its picture's symbol among its color's, so arcana that look alike sit together.
 */
public record BuildReference(
        UUID id,
        String code,
        @Nullable String color,
        @Nullable Integer tier,
        @Nullable String branchCode,
        @Nullable Integer symbolOrder
) {
    public static BuildReference of(UUID id, String code) {
        return new BuildReference(id, code, null, null, null, null);
    }
}
