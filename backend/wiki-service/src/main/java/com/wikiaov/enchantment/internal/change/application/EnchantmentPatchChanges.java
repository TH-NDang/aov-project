package com.wikiaov.enchantment.internal.change.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.enchantment.internal.application.EnchantmentErrorCode;
import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentIdentityRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentRevisionRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentTranslationRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentIdentity;
import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentRevision;
import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentTranslation;
import com.wikiaov.enchantment.internal.change.persistence.EnchantmentPatchChangeRepository;
import com.wikiaov.enchantment.internal.change.persistence.entity.EnchantmentPatchChange;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchDataReviews;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogCause;
import com.wikiaov.platform.CatalogChangeProvider;
import com.wikiaov.platform.CatalogChanges;
import com.wikiaov.platform.CatalogChanges.Entry;
import com.wikiaov.platform.CatalogChanges.Kind;
import com.wikiaov.platform.CatalogSnapshot;
import com.wikiaov.platform.CatalogText;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class EnchantmentPatchChanges implements CatalogChangeProvider {
    private final PatchDataReviews dataReviews;
    private final EnchantmentPatchChangeRepository changes;
    private final EnchantmentIdentityRepository identities;
    private final EnchantmentRevisionRepository revisions;
    private final EnchantmentTranslationRepository translations;
    private final GameplayContexts contexts;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public EnchantmentPatchChanges(PatchDataReviews dataReviews, EnchantmentPatchChangeRepository changes,
            EnchantmentIdentityRepository identities,
            EnchantmentRevisionRepository revisions, EnchantmentTranslationRepository translations,
            GameplayContexts contexts, CurrentActor actors, AuditLog audit, Clock clock) {
        this.dataReviews = dataReviews;
        this.changes = changes;
        this.identities = identities;
        this.revisions = revisions;
        this.translations = translations;
        this.contexts = contexts;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @Override
    public String domain() {
        return "ENCHANTMENT";
    }

    @Override
    public List<Entry> changes(UUID rulesetId, UUID patchVariantId, String locale) {
        contexts.requireRuleset(rulesetId);
        var facts = patchVariantId == null
                ? changes.findByRulesetId(rulesetId)
                : changes.findByRulesetIdAndPatchVariantId(rulesetId, patchVariantId);
        var snapshots = patchVariantId == null
                ? revisions.findByRulesetIdAndState(rulesetId, RevisionState.PUBLISHED)
                : revisions.publishedForChanges(rulesetId, patchVariantId);
        if (snapshots.isEmpty()) {
            return List.of();
        }

        var byId = new HashMap<UUID, EnchantmentRevision>();
        snapshots.forEach(r -> byId.put(r.getId(), r));
        var names = translations.findByRevisionIdIn(new ArrayList<>(byId.keySet())).stream()
                .collect(Collectors.groupingBy(EnchantmentTranslation::getRevisionId));
        var owners = identities.findAllById(snapshots.stream().map(EnchantmentRevision::getOwnerId).distinct().toList())
                .stream()
                .collect(Collectors.toMap(EnchantmentIdentity::getId, i -> i));
        var result = new ArrayList<Entry>(recordedEntries(facts, byId, names, owners, rulesetId, locale));
        result.addAll(observedEntries(snapshots, facts, patchVariantId, names, owners, rulesetId, locale));
        result.sort(Comparator.comparing(Entry::code).thenComparing(e -> e.patchVariantId().toString()));
        return result;
    }

    /**
     * The changes editors confirmed, each with the name and icon its snapshot has now: a correction published for the
     * same patch may have replaced them.
     */
    private List<Entry> recordedEntries(List<EnchantmentPatchChange> facts, Map<UUID, EnchantmentRevision> byId,
            Map<UUID, List<EnchantmentTranslation>> names, Map<UUID, EnchantmentIdentity> owners, UUID rulesetId,
            String locale) {
        var result = new ArrayList<Entry>();
        for (var fact : facts) {
            var r = byId.get(fact.getToRevisionId());
            if (r == null) {
                continue;
            }
            var shown = CatalogSnapshot.corrected(r, byId.values());
            var copy = CatalogText.select(
                    names.getOrDefault(shown.getId(), List.of()).stream().map(EnchantmentTranslation::content).toList(),
                    locale);
            var summary = CatalogChanges.summary(fact.getTranslations(), locale);
            var owner = owners.get(r.getOwnerId());
            result.add(new Entry(fact.getId(), domain(), owner.getId(), owner.getCode(),
                    copy.isEmpty() ? owner.getCode() : copy.getFirst().name(), shown.getIconAssetId(), rulesetId,
                    fact.getPatchVariantId(), fact.getFromRevisionId(), r.getId(), fact.getKinds(),
                    summary == null ? null : summary.text(), summary == null ? null : summary.locale(),
                    fact.getSourceUrl(), true, fact.getRecordedAt()));
        }
        return result;
    }

    /**
     * The published baselines and gameplay snapshots of a patch that no confirmed change covers, newest revision per
     * entry and patch, listed as unconfirmed observations.
     */
    private List<Entry> observedEntries(List<EnchantmentRevision> snapshots, List<EnchantmentPatchChange> facts,
            UUID patchVariantId,
            Map<UUID, List<EnchantmentTranslation>> names, Map<UUID, EnchantmentIdentity> owners, UUID rulesetId,
            String locale) {
        var result = new ArrayList<Entry>();
        var grouped = new HashMap<String, EnchantmentRevision>();
        for (var r : snapshots) {
            if (r.getEffectiveFromPatchVariantId() == null
                    || (patchVariantId != null && !patchVariantId.equals(r.getEffectiveFromPatchVariantId()))
                    || !r.getCause().gameplay()) {
                continue;
            }
            if (facts.stream().anyMatch(f -> f.getOwnerId().equals(r.getOwnerId())
                    && f.getPatchVariantId().equals(r.getEffectiveFromPatchVariantId()))) {
                continue;
            }
            String key = r.getOwnerId() + "/" + r.getEffectiveFromPatchVariantId();
            grouped.merge(key, r, (a, b) -> a.getRevisionNo() > b.getRevisionNo() ? a : b);
        }

        for (var r : grouped.values()) {
            var owner = owners.get(r.getOwnerId());
            var shown = CatalogSnapshot.corrected(r, snapshots);
            var copy = CatalogText.select(
                    names.getOrDefault(shown.getId(), List.of()).stream().map(EnchantmentTranslation::content).toList(),
                    locale);
            result.add(new Entry(r.getId(), domain(), owner.getId(), owner.getCode(),
                    copy.isEmpty() ? owner.getCode() : copy.getFirst().name(), shown.getIconAssetId(), rulesetId,
                    r.getEffectiveFromPatchVariantId(), r.getSourceRevisionId(), r.getId(),
                    List.of(r.getCause() == CatalogCause.DATA_BASELINE ? Kind.DATA_BASELINE : Kind.UPDATED),
                    null, null, null, false, r.getPublishedAt()));
        }

        return result;
    }

    /**
     * Records what a patch did to an entry, once per entry and patch. A build of the test server keeps changing until a
     * market gets it, so until then recording again replaces what is on record (ADR-052).
     */
    @Transactional
    @PreAuthorize("hasAuthority('enchantment:publish') and hasAuthority('patch:write')")
    public UUID record(UUID ownerId, CatalogChanges.Record input) {
        var owner = identities.lockById(ownerId).orElseThrow(
                () -> new ApiException(EnchantmentErrorCode.ENCHANTMENT_NOT_FOUND, "The catalog entry was not found."));

        reject(CatalogChanges.requestProblem(input));

        var target = revisions.findById(input.toRevisionId()).filter(r -> r.getOwnerId().equals(ownerId))
                .orElseThrow(() -> new ApiException(EnchantmentErrorCode.ENCHANTMENT_INVALID_CONTENT,
                        "The target revision was not found."));
        var patch = contexts.variant(input.patchVariantId());
        boolean removed = input.kinds().contains(Kind.REMOVED);
        if (target.getState() != RevisionState.PUBLISHED || !patch.published()
                || !target.getRulesetId().equals(patch.rulesetId())
                || target.getEffectiveFromPatchVariantId() == null
                || !target.getCause().gameplay()) {
            invalid("Use a published gameplay or baseline snapshot and a published patch in the same ruleset.");
        }
        if (removed) {
            if (input.kinds().size() != 1 || contexts.variant(target.getEffectiveFromPatchVariantId())
                    .rulesetOrdinal() > patch.rulesetOrdinal()) {
                invalid("A removal must reference a snapshot at or before the removal patch.");
            }
        } else if (!input.patchVariantId().equals(target.getEffectiveFromPatchVariantId())) {
            invalid("The target snapshot must belong to the selected patch.");
        }
        reject(CatalogChanges.kindsProblem(input, target.getCause(), removed));

        requireSource(ownerId, input, target, patch);

        reject(CatalogChanges.evidenceProblem(input));

        var recorded = changes.findByOwnerIdAndPatchVariantId(ownerId, input.patchVariantId());
        if (recorded.isPresent() && !contexts.isTestBuildNotOut(input.patchVariantId())) {
            throw new ApiException(EnchantmentErrorCode.ENCHANTMENT_CONFLICT,
                    "A confirmed change already exists for this entry and patch.");
        }

        return save(recorded.orElseGet(EnchantmentPatchChanges::unrecorded), ownerId, input, target);
    }

    /** The previous snapshot a change names is an earlier published snapshot of the same entry and ruleset. */
    private void requireSource(UUID ownerId, CatalogChanges.Record input, EnchantmentRevision target,
            PatchVariantReference patch) {
        if (input.fromRevisionId() == null) {
            return;
        }

        var from = revisions.findById(input.fromRevisionId())
                .orElseThrow(() -> new ApiException(EnchantmentErrorCode.ENCHANTMENT_INVALID_CONTENT,
                        "The source revision was not found."));
        if (!from.getOwnerId().equals(ownerId) || !from.getRulesetId().equals(target.getRulesetId())
                || from.getState() != RevisionState.PUBLISHED || from.getEffectiveFromPatchVariantId() == null
                || contexts.variant(from.getEffectiveFromPatchVariantId()).rulesetOrdinal() >= patch
                        .rulesetOrdinal()) {
            invalid("The source must be an earlier published snapshot of the same entry and ruleset.");
        }
    }

    private static EnchantmentPatchChange unrecorded() {
        var fact = new EnchantmentPatchChange();
        fact.setId(UUID.randomUUID());
        return fact;
    }

    /** Stores the confirmed change, marks the patch data for review and records the audit entry. */
    private UUID save(EnchantmentPatchChange fact, UUID ownerId, CatalogChanges.Record input,
            EnchantmentRevision target) {
        var actor = actors.require();
        fact.setOwnerId(ownerId);
        fact.setRulesetId(target.getRulesetId());
        fact.setPatchVariantId(input.patchVariantId());
        fact.setFromRevisionId(input.fromRevisionId());
        fact.setToRevisionId(target.getId());
        fact.setKinds(List.copyOf(input.kinds()));
        fact.setTranslations(List.copyOf(input.translations()));
        fact.setSourceUrl(input.sourceUrl());
        fact.setRecordedAt(clock.instant());
        fact.setRecordedByIssuer(actor.issuer());
        fact.setRecordedBySubject(actor.subject());
        changes.saveAndFlush(fact);
        dataReviews.markDirty(input.patchVariantId());
        audit.record(new AuditEntry(actor, "ENCHANTMENT_PATCH_CHANGE_RECORDED", CatalogAggregates.ENCHANTMENT, ownerId,
                target.getId(),
                null, null, null, Map.of("changeSetId", fact.getId())));

        return fact.getId();
    }

    /** Answers a broken shared change rule (ADR-031) with this catalog's invalid-content error. */
    private void reject(@Nullable String problem) {
        if (problem != null) {
            invalid(problem);
        }
    }

    private void invalid(String detail) {
        throw new ApiException(EnchantmentErrorCode.ENCHANTMENT_INVALID_CONTENT, detail);
    }
}
