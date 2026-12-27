package com.wikiaov.patch.internal.authoring.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.patch.internal.application.PatchCommands.Patch;
import com.wikiaov.patch.internal.application.PatchCommands.SeasonPatch;
import com.wikiaov.patch.internal.application.PatchCommands.Title;
import com.wikiaov.patch.internal.application.PatchCommands.Variant;
import com.wikiaov.patch.internal.application.PatchErrorCode;
import com.wikiaov.patch.internal.authoring.persistence.GamePatchRepository;
import com.wikiaov.patch.internal.authoring.persistence.GamePatchTranslationRepository;
import com.wikiaov.patch.internal.authoring.persistence.PatchVariantRepository;
import com.wikiaov.patch.internal.authoring.persistence.entity.GamePatch;
import com.wikiaov.patch.internal.authoring.persistence.entity.GamePatchTranslation;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.domain.PatchStatus;
import com.wikiaov.patch.internal.domain.PatchVariantStatus;
import com.wikiaov.patch.internal.ruleset.persistence.GameplayRulesetRepository;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;

@Component
public class PatchDrafts {
    private final GameplayRulesetRepository rulesets;
    private final GamePatchRepository patches;
    private final GamePatchTranslationRepository translations;
    private final PatchVariantRepository variants;
    private final SeasonPatchPlacement seasonPlacement;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public PatchDrafts(GameplayRulesetRepository rulesets, GamePatchRepository patches,
            GamePatchTranslationRepository translations, PatchVariantRepository variants,
            SeasonPatchPlacement seasonPlacement, CurrentActor actors, AuditLog audit, Clock clock) {
        this.rulesets = rulesets;
        this.patches = patches;
        this.translations = translations;
        this.variants = variants;
        this.seasonPlacement = seasonPlacement;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    public UUID patch(Patch input) {
        UUID id = UUID.randomUUID();
        var actor = actors.require();
        var entity = new GamePatch();
        entity.setId(id);
        entity.setCode(input.code());
        entity.setStatus(PatchStatus.DRAFT);
        entity.setCreatedAt(clock.instant());
        entity.setCreatedByIssuer(actor.issuer());
        entity.setCreatedBySubject(actor.subject());
        persist(() -> patches.saveAndFlush(entity));
        for (var text : input.translations()) {
            persist(() -> translations.saveAndFlush(new GamePatchTranslation(id, text.locale(), text.title(),
                    text.summary(), text.description())));
        }

        record("PATCH_CREATED", id);

        return id;
    }

    /**
     * Renames the patch in one locale, with its introduction when the input has one, adding that locale's text when the
     * patch has none yet.
     */
    public void rename(UUID patchId, Title input) {
        patches.lockById(patchId).orElseThrow(PatchDrafts::notFound);
        String title = input.title().strip();
        String summary = input.summary() == null ? null : input.summary().strip();

        int known = summary == null
                ? translations.rename(patchId, input.locale(), title)
                : translations.introduce(patchId, input.locale(), title, summary);
        if (known == 0) {
            persist(() -> translations.saveAndFlush(new GamePatchTranslation(patchId, input.locale(), title,
                    summary == null ? "" : summary, null)));
        }

        record("PATCH_RENAMED", patchId);
    }

    public UUID variant(UUID patchId, Variant input) {
        rulesets.lockById(input.rulesetId()).orElseThrow(PatchDrafts::notFound);
        patches.lockById(patchId).orElseThrow(PatchDrafts::notFound);
        long ordinal = input.rulesetOrdinal();
        if (input.beforeVariantId() != null) {
            var anchor = variants.lockById(input.beforeVariantId()).orElseThrow(PatchDrafts::notFound);
            if (!anchor.getRulesetId().equals(input.rulesetId())) {
                throw invalid("The insertion anchor must belong to the same ruleset.");
            }
            ordinal = anchor.getRulesetOrdinal();
            variants.makeOrdinalSpace(input.rulesetId(), ordinal);
        }

        var entity = new PatchVariant();
        entity.setId(UUID.randomUUID());
        entity.setPatchId(patchId);
        entity.setRulesetId(input.rulesetId());
        entity.setVariantCode(input.variantCode());
        entity.setRulesetOrdinal(ordinal);
        entity.setStatus(PatchVariantStatus.DRAFT);
        entity.setCreatedAt(clock.instant());
        persist(() -> variants.saveAndFlush(entity));

        record("PATCH_VARIANT_CREATED", entity.getId());

        return entity.getId();
    }

    public UUID seasonPatch(SeasonPatch input) {
        var placement = seasonPlacement.choosePlacement(input);
        UUID patchId = patch(input.patch());
        UUID variantId = variant(patchId, new Variant(input.rulesetId(), input.patch().code(),
                placement.appendOrdinal(), placement.beforeVariantId()));
        variants.lockById(variantId).orElseThrow(PatchDrafts::notFound).setSeasonId(input.seasonId());
        return variantId;
    }

    /** Puts an unseasoned patch into a season; returns false when it already is in that season. */
    public boolean assignSeason(UUID variantId, UUID seasonId) {
        var snapshot = variants.snapshotById(variantId).orElseThrow(PatchDrafts::notFound);
        rulesets.lockById(snapshot.getRulesetId()).orElseThrow(PatchDrafts::notFound);
        var variant = variants.lockById(variantId).orElseThrow(PatchDrafts::notFound);

        if (seasonId.equals(variant.getSeasonId())) {
            return false;
        }
        if (variant.getSeasonId() != null) {
            throw new ApiException(PatchErrorCode.PATCH_CONFLICT, "The patch already belongs to another season.");
        }
        seasonPlacement.requireSeasonOrder(variant, seasonId);

        variant.setSeasonId(seasonId);
        record("PATCH_VARIANT_SEASON_ASSIGNED", variantId);
        return true;
    }

    /**
     * Records the day the game's test server opened the patch, or clears it (ADR-052). The day may move while the patch
     * waits; the Wiki lists the patch on its test server page until the market reaches it. The day of a build that is
     * not out cannot go once a later patch is: it is what keeps the build's values out of that patch (ADR-091).
     */
    public void testServer(UUID variantId, @Nullable LocalDate openedOn) {
        var snapshot = variants.snapshotById(variantId).orElseThrow(PatchDrafts::notFound);
        rulesets.lockById(snapshot.getRulesetId()).orElseThrow(PatchDrafts::notFound);
        var variant = variants.lockById(variantId).orElseThrow(PatchDrafts::notFound);
        if (Objects.equals(variant.getTestOpenedOn(), openedOn)) {
            return;
        }

        Instant now = clock.instant();
        if (openedOn == null && variant.isTestBuildNotOut(now)
                && variants.laterPatchOut(variant.getRulesetId(), variant.getRulesetOrdinal(), now)) {
            throw new ApiException(PatchErrorCode.PATCH_TEST_DAY_IN_USE,
                    "A later patch is already out; without its test server day this build would change it.");
        }

        variant.setTestOpenedOn(openedOn);
        record(openedOn == null ? "PATCH_VARIANT_TEST_SERVER_CLEARED" : "PATCH_VARIANT_TEST_SERVER_SET", variantId);
    }

    public void publish(UUID variantId) {
        var snapshot = variants.snapshotById(variantId).orElseThrow(PatchDrafts::notFound);
        rulesets.lockById(snapshot.getRulesetId()).orElseThrow(PatchDrafts::notFound);
        var variant = variants.lockById(variantId).orElseThrow(PatchDrafts::notFound);
        if (variant.getStatus() == PatchVariantStatus.PUBLISHED) {
            return;
        }
        variant.setStatus(PatchVariantStatus.PUBLISHED);
        variant.setPublishedAt(clock.instant());
        patches.lockById(variant.getPatchId()).orElseThrow(PatchDrafts::notFound).setStatus(PatchStatus.PUBLISHED);
        record("PATCH_VARIANT_PUBLISHED", variantId);
    }

    private void record(String action, UUID id) {
        audit.record(AuditEntry.of(actors.require(), action, CatalogAggregates.PATCH, id));
    }

    private static void persist(Supplier<?> operation) {
        try {
            operation.get();
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(PatchErrorCode.PATCH_CONFLICT, "The patch operation conflicts with existing data.");
        }
    }

    private static ApiException invalid(String detail) {
        return new ApiException(PatchErrorCode.PATCH_INVALID, detail);
    }

    private static ApiException notFound() {
        return new ApiException(PatchErrorCode.PATCH_NOT_FOUND, "Patch resource does not exist.");
    }
}
