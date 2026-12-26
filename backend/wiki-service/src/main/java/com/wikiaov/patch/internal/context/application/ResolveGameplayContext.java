package com.wikiaov.patch.internal.context.application;

import com.wikiaov.patch.AuthoringContext;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.patch.PatchVariantTitle;
import com.wikiaov.patch.RulesetReference;
import com.wikiaov.patch.internal.application.PatchErrorCode;
import com.wikiaov.patch.internal.application.RegionErrorCode;
import com.wikiaov.patch.internal.authoring.persistence.PatchVariantRepository;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.context.persistence.GameplayContextRepository;
import com.wikiaov.patch.internal.domain.PatchLifecycleState;
import com.wikiaov.patch.internal.domain.PatchVariantStatus;
import com.wikiaov.patch.internal.ruleset.persistence.GameplayRulesetRepository;
import com.wikiaov.patch.internal.ruleset.persistence.RegionRepository;
import com.wikiaov.patch.internal.season.persistence.RankedSeasonRepository;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ResolveGameplayContext implements GameplayContexts {
    private final GameplayContextRepository contexts;
    private final RegionRepository regions;
    private final PatchVariantRepository variants;
    private final RankedSeasonRepository seasons;
    private final GameplayRulesetRepository rulesets;
    private final TestServerVariants testServer;
    private final Clock clock;

    public ResolveGameplayContext(GameplayContextRepository contexts, RegionRepository regions,
            PatchVariantRepository variants, RankedSeasonRepository seasons, GameplayRulesetRepository rulesets,
            TestServerVariants testServer, Clock clock) {
        this.contexts = contexts;
        this.regions = regions;
        this.variants = variants;
        this.seasons = seasons;
        this.rulesets = rulesets;
        this.testServer = testServer;
        this.clock = clock;
    }

    @Override
    public Optional<GameplayContext> find(String region, Instant at) {
        regions.findByCodeAndLifecycleState(region, PatchLifecycleState.ACTIVE).orElseThrow(
                () -> new ApiException(RegionErrorCode.UNSUPPORTED_REGION, "The requested region is unavailable."));
        return contexts.effective(region, at, PageRequest.of(0, 1)).stream().findFirst();
    }

    @Override
    public GameplayContext resolve(String region, Instant at) {
        return find(region, at).orElseThrow(() -> new ApiException(PatchErrorCode.PATCH_CONTEXT_UNAVAILABLE,
                "No verified gameplay context is available for this region and time."));
    }

    @Override
    public GameplayContext resolveCatalog(String region, Instant at, UUID seasonId, UUID patchVariantId) {
        var current = resolve(region, at);
        if (seasonId == null && patchVariantId == null) {
            return current;
        }

        var reached = contexts.catalogPatches(current.rulesetId(), at, current.rulesetOrdinal(), seasonId,
                patchVariantId, PageRequest.of(0, 1)).stream().findFirst();
        if (reached.isEmpty()) {
            return onTestServer(current, at, seasonId, patchVariantId).orElseThrow(
                    () -> new ApiException(PatchErrorCode.PATCH_NOT_FOUND,
                            "The requested season or patch is unavailable for this catalog."));
        }

        var selected = reached.get();
        if (selected.getId().equals(current.patchVariantId())) {
            return current;
        }

        var date = contexts.catalogDates(current.regionId(), List.of(selected.getId()), at).stream().findFirst()
                .orElse(null);
        return new GameplayContext(current.regionId(), current.regionCode(), current.rulesetId(), current.rulesetCode(),
                selected.getPatchId(), selected.getCode(), selected.getId(), selected.getOrdinal(),
                date == null ? null : date.getEffectiveAt());
    }

    /** A patch the market has not reached is read only when it is asked for by name, never through its season. */
    private Optional<GameplayContext> onTestServer(GameplayContext current, Instant at, UUID seasonId,
            UUID patchVariantId) {
        if (patchVariantId == null) {
            return Optional.empty();
        }

        return testServer.ahead(current, at).stream()
                .filter(entry -> entry.variant().getId().equals(patchVariantId)
                        && (seasonId == null || seasonId.equals(entry.variant().getSeasonId())))
                .findFirst()
                .map(entry -> new GameplayContext(current.regionId(), current.regionCode(), current.rulesetId(),
                        current.rulesetCode(), entry.patch().getId(), entry.patch().getCode(), patchVariantId,
                        entry.variant().readingOrdinal(at), null));
    }

    @Override
    public List<GameplayContext> active(Instant at) {
        return regions.findByLifecycleState(PatchLifecycleState.ACTIVE).stream()
                .flatMap(region -> find(region.getCode(), at).stream()).toList();
    }

    @Override
    public void requireRuleset(UUID rulesetId) {
        if (!rulesets.existsByIdAndLifecycleState(rulesetId, PatchLifecycleState.ACTIVE)) {
            throw new ApiException(PatchErrorCode.PATCH_INVALID, "The ruleset is unavailable.");
        }
    }

    @Override
    public PatchVariantReference variant(UUID variantId) {
        return variantView(variants.findById(variantId).orElseThrow(
                () -> new ApiException(PatchErrorCode.PATCH_NOT_FOUND, "The patch variant does not exist.")));
    }

    @Override
    public boolean isTestBuildNotOut(UUID variantId) {
        return variants.findById(variantId).filter(variant -> variant.isTestBuildNotOut(clock.instant())).isPresent();
    }

    @Override
    public Optional<PatchVariantReference> findVariant(UUID variantId) {
        return variants.findById(variantId).map(this::variantView);
    }

    @Override
    public List<PatchVariantTitle> variantTitles() {
        return variants.titles();
    }

    @Override
    public String patchCode(UUID variantId) {
        return variants.patchCode(variantId).orElseThrow(
                () -> new ApiException(PatchErrorCode.PATCH_NOT_FOUND, "The patch variant does not exist."));
    }

    @Override
    public List<PatchVariantReference> catalogVariants(UUID seasonId) {
        if (seasonId != null && !seasons.existsById(seasonId)) {
            throw new ApiException(PatchErrorCode.PATCH_NOT_FOUND, "The season does not exist.");
        }
        return (seasonId == null ? variants.findAll() : variants.findBySeasonId(seasonId)).stream()
                .map(this::variantView).toList();
    }

    @Override
    public List<RulesetReference> rulesets() {
        return rulesets.activeReferences();
    }

    @Override
    public List<PatchVariantReference> rulesetVariants(UUID rulesetId) {
        return variants.referencesByRuleset(rulesetId, clock.instant());
    }

    @Override
    public List<AuthoringContext> authoring(UUID regionId, UUID seasonId) {
        var found = regionId == null
                ? contexts.authoringBySeason(seasonId)
                : contexts.authoringByMarket(regionId, seasonId);
        return found.stream().map(this::inReadingOrder).toList();
    }

    @Override
    public AuthoringContext authoringContext(UUID contextId) {
        var shared = contexts.sharedAuthoringContext(contextId);
        if (!shared.isEmpty()) {
            return inReadingOrder(shared.getFirst());
        }
        // Keep accepted jobs using legacy release IDs executable after migration.
        return contexts.legacyAuthoringContext(contextId).stream().findFirst().map(this::inReadingOrder)
                .orElseThrow(() -> new ApiException(PatchErrorCode.PATCH_CONTEXT_UNAVAILABLE,
                        "Choose a patch within a known season."));
    }

    /** The projection holds the stored place; writers compare it with {@link #variant}, so it has to follow suit. */
    private AuthoringContext inReadingOrder(AuthoringContext context) {
        return context.withRulesetOrdinal(variant(context.patchVariantId()).rulesetOrdinal());
    }

    private PatchVariantReference variantView(PatchVariant variant) {
        return new PatchVariantReference(variant.getId(), variant.getPatchId(), variant.getRulesetId(),
                variant.getSeasonId(), variant.readingOrdinal(clock.instant()),
                variant.getStatus() == PatchVariantStatus.PUBLISHED);
    }
}
