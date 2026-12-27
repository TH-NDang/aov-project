package com.wikiaov.patch;

import java.util.UUID;

/**
 * A patch variant as other modules read it. {@code rulesetOrdinal} is where readers place the patch in its ruleset: a
 * build of the test server that is not out comes after every patch that is (ADR-091).
 */
public record PatchVariantReference(
        UUID id,
        UUID patchId,
        UUID rulesetId,
        UUID seasonId,
        long rulesetOrdinal,
        boolean published
) {
}
