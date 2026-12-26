package com.wikiaov.patch;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public interface GameplayContexts {
    /**
     * Finds the verified context of an open region, or nothing when the region has none at that moment. Callers that
     * can answer without a context use this instead of catching PATCH_CONTEXT_UNAVAILABLE from {@link #resolve}: an
     * exception that leaves this transactional bean marks the caller's transaction rollback-only, and its commit then
     * fails even though the exception was caught.
     *
     * @throws com.wikiaov.platform.ApiException UNSUPPORTED_REGION when the region is unknown or not open
     */
    Optional<GameplayContext> find(String region, Instant at);

    /**
     * Same as {@link #find}, but a region without a verified context fails with PATCH_CONTEXT_UNAVAILABLE.
     */
    GameplayContext resolve(String region, Instant at);

    /**
     * The moment a catalog is read at: the patch named, the newest patch of the season named, or the one in force when
     * neither is given. A patch on the test server (ADR-052) is answered only when it is named itself, so no other read
     * reaches what the market has not; such a context has no effective time.
     *
     * @throws com.wikiaov.platform.ApiException PATCH_NOT_FOUND when the market has not reached the patch or season
     */
    GameplayContext resolveCatalog(String region, Instant at, UUID seasonId, UUID patchVariantId);

    List<GameplayContext> active(Instant at);

    void requireRuleset(UUID rulesetId);

    PatchVariantReference variant(UUID variantId);

    /**
     * Same as {@link #variant}, but an unknown variant answers nothing, so a caller can turn it into its own error
     * without the rollback-only mark {@link #find} describes.
     */
    Optional<PatchVariantReference> findVariant(UUID variantId);

    /**
     * Whether the patch is a build of the test server that no open market has got yet (ADR-091), so what is recorded
     * for it may still change.
     */
    boolean isTestBuildNotOut(UUID variantId);

    /** The titles of every patch variant in every locale, for pickers and matching imported data. */
    List<PatchVariantTitle> variantTitles();

    /**
     * Where a variant stands in its ruleset; later patches have higher numbers, a test build that is not out has the
     * highest (ADR-091), and an observation without a patch is 0. The four warehouse catalogs order their revisions with it (ADR-031).
     */
    static long rulesetOrdinal(GameplayContexts contexts, @Nullable UUID variantId) {
        return variantId == null ? 0 : contexts.variant(variantId).rulesetOrdinal();
    }

    String patchCode(UUID variantId);

    List<PatchVariantReference> catalogVariants(UUID seasonId);

    List<PatchVariantReference> rulesetVariants(UUID rulesetId);

    List<RulesetReference> rulesets();

    List<AuthoringContext> authoring(UUID regionId, UUID seasonId);

    AuthoringContext authoringContext(UUID releaseId);
}
