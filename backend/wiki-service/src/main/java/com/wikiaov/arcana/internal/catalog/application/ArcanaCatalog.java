package com.wikiaov.arcana.internal.catalog.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.arcana.internal.application.ArcanaCommands.Create;
import com.wikiaov.arcana.internal.application.ArcanaCommands.Fork;
import com.wikiaov.arcana.internal.application.ArcanaCommands.Mutation;
import com.wikiaov.arcana.internal.application.ArcanaCommands.Update;
import com.wikiaov.arcana.internal.application.ArcanaErrorCode;
import com.wikiaov.arcana.internal.application.response.ArcanaView;
import com.wikiaov.arcana.internal.catalog.persistence.ArcanaIdentityRepository;
import com.wikiaov.arcana.internal.catalog.persistence.ArcanaRevisionRepository;
import com.wikiaov.arcana.internal.catalog.persistence.entity.ArcanaIdentity;
import com.wikiaov.arcana.internal.catalog.persistence.entity.ArcanaRevision;
import com.wikiaov.arcana.internal.domain.ArcanaContent;
import com.wikiaov.arcana.internal.slug.application.ArcanaSlugs;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchDataReviews;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogCause;
import com.wikiaov.platform.CatalogText.Translation;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.RemovedCatalogEntry;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class ArcanaCatalog {
    private final PatchDataReviews dataReviews;
    private final ArcanaIdentityRepository identities;
    private final ArcanaRevisionRepository revisions;
    private final GameplayContexts contexts;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;
    private final ArcanaCatalogQueries queries;
    private final ArcanaRevisionContent revisionContent;
    private final ArcanaContentRules contentRules;
    private final ArcanaSlugs slugs;

    public ArcanaCatalog(PatchDataReviews dataReviews, ArcanaIdentityRepository identities,
            ArcanaRevisionRepository revisions, GameplayContexts contexts, CurrentActor actors, AuditLog audit,
            Clock clock, ArcanaCatalogQueries queries, ArcanaRevisionContent revisionContent,
            ArcanaContentRules contentRules, ArcanaSlugs slugs) {
        this.dataReviews = dataReviews;
        this.identities = identities;
        this.revisions = revisions;
        this.contexts = contexts;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
        this.queries = queries;
        this.revisionContent = revisionContent;
        this.contentRules = contentRules;
        this.slugs = slugs;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public PageSlice<ArcanaView> drafts(UUID rulesetId, String locale, String q, int page, int size) {
        return queries.list(rulesetId, locale, q, page, size, null, null, false, true);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public PageSlice<ArcanaView> list(UUID rulesetId, String locale, String q, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnchanged) {
        return queries.list(rulesetId, locale, q, page, size, seasonId, patchVariantId, includeUnchanged);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public ArcanaView latest(UUID id, UUID rulesetId) {
        return queries.latest(id, rulesetId);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public ArcanaView read(UUID id, UUID revisionId) {
        return queries.read(id, revisionId);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public List<ArcanaView.Revision> history(UUID id) {
        return queries.history(id);
    }

    @PreAuthorize("hasAuthority('arcana:write')")
    public ArcanaView create(Create input) {
        if (identities.findByCode(input.code()).isPresent()) {
            conflict("The code is already in use.");
        }
        if (slugs.isSlug(input.code())) {
            conflict("The code is another entry's public slug.");
        }
        requireObservationContext(input.rulesetId(), input.effectiveFromPatchVariantId(), false);

        var owner = createIdentity(input.code());
        var content = initialContent(input);
        contentRules.validate(content);

        var revision = newDraft(owner, input.rulesetId(), null, CatalogCause.DATA_BASELINE,
                input.effectiveFromPatchVariantId());
        revisionContent.saveContent(revision, content);
        recordAuditEvent("CREATED", owner, revision, null);

        return revisionContent.view(owner, revision);
    }

    @PreAuthorize("hasAuthority('arcana:write')")
    public ArcanaView fork(UUID id, Fork input) {
        var owner = lockIdentity(id);
        var source = queries.revision(id, input.sourceRevisionId());
        requireForkSource(source, input);
        UUID effective = resolveForkContext(source, input);

        var revision = newDraft(owner, input.rulesetId(), source.getId(), CatalogCause.ofFork(input.cause()),
                effective);
        revisionContent.saveContent(revision, revisionContent.content(source));
        recordAuditEvent("DRAFT_CREATED", owner, revision, input.changeNote());

        return revisionContent.view(owner, revision);
    }

    @PreAuthorize("hasAuthority('arcana:write')")
    public ArcanaView update(UUID id, UUID revisionId, Update input) {
        var owner = lockIdentity(id);
        var revision = requireEditableDraft(id, revisionId, input.expectedVersion());

        contentRules.validate(input.content());
        requireTranslationOnlyChange(revision, input.content());
        boolean contextChanged = updateObservationContext(revision, input);

        if (revisionContent.content(revision).equals(input.content()) && !contextChanged) {
            return revisionContent.view(owner, revision);
        }

        revisionContent.saveContent(revision, input.content());
        advanceVersion(revision);
        recordAuditEvent("DRAFT_UPDATED", owner, revision, input.changeNote());

        return revisionContent.view(owner, revision);
    }

    @PreAuthorize("hasAuthority('arcana:publish')")
    public ArcanaView publish(UUID id, UUID revisionId, Mutation input) {
        var owner = lockIdentity(id);
        var revision = requireEditableDraft(id, revisionId, input.expectedVersion());
        requireObservationContext(revision.getRulesetId(), revision.getEffectiveFromPatchVariantId(), true);
        var content = revisionContent.content(revision);
        var missing = contentRules.missing(content);
        if (!missing.isEmpty()) {
            throw new ApiException(ArcanaErrorCode.ARCANA_INVALID_CONTENT,
                    "Complete the required fields before publication.", Map.of("missingFields", missing));
        }
        contentRules.validate(content);

        publishRevision(revision);
        recordAuditEvent("PUBLISHED", owner, revision, input.changeNote());
        slugs.ensureMissing(List.of(id));

        return revisionContent.view(owner, revision);
    }

    @PreAuthorize("hasAuthority('arcana:write')")
    public ArcanaView discard(UUID id, UUID revisionId, Mutation input) {
        var owner = lockIdentity(id);
        var revision = requireEditableDraft(id, revisionId, input.expectedVersion());

        revision.setState(RevisionState.DISCARDED);
        advanceVersion(revision);
        recordAuditEvent("DRAFT_DISCARDED", owner, revision, input.changeNote());

        return revisionContent.view(owner, revision);
    }

    public List<MediaUsage> usages(UUID assetId) {
        return queries.usages(assetId);
    }

    public Map<UUID, List<MediaUsage>> allUsages() {
        return queries.allUsages();
    }

    @Transactional(readOnly = true)
    public PageSlice<ArcanaView> published(String region, String locale, int page, int size) {
        return queries.published(region, locale, page, size);
    }

    @Transactional(readOnly = true)
    public PageSlice<ArcanaView> published(String region, String locale, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        return queries.published(region, locale, page, size, seasonId, patchVariantId, includeUnscoped);
    }

    @Transactional(readOnly = true)
    public PageSlice<RemovedCatalogEntry<ArcanaView>> removed(String region, String locale, int page, int size) {
        return queries.removed(region, locale, page, size);
    }

    @Transactional(readOnly = true)
    public ArcanaView publishedOne(UUID id, String region, String locale) {
        return queries.publishedOne(id, region, locale);
    }

    @Transactional(readOnly = true)
    public ArcanaView publishedOne(UUID id, String region, String locale,
            UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        return queries.publishedOne(id, region, locale, seasonId, patchVariantId, includeUnscoped);
    }

    private ArcanaContent initialContent(Create input) {
        return input.content() == null
                ? new ArcanaContent(null, null, null, List.of(),
                        List.of(new Translation(input.initialLocale(), input.name(), null, null, null, null)), null)
                : input.content();
    }

    private void requireForkSource(ArcanaRevision source, Fork input) {
        if (source.getState() != RevisionState.PUBLISHED || !source.getRulesetId().equals(input.rulesetId())) {
            fail("The source must be published in the selected ruleset.");
        }
        if (CatalogCause.ofFork(input.cause()) == null) {
            fail("Invalid revision cause.");
        }
    }

    private UUID resolveForkContext(ArcanaRevision source, Fork input) {
        UUID effective = input.effectiveFromPatchVariantId() == null
                ? source.getEffectiveFromPatchVariantId()
                : input.effectiveFromPatchVariantId();
        requireObservationContext(input.rulesetId(), effective, false);
        if (patchOrdinal(source) > patchOrdinal(effective)) {
            fail("A future snapshot cannot reconstruct an earlier patch.");
        }
        if (CatalogCause.ofFork(input.cause()) != CatalogCause.GAME_PATCH
                && !Objects.equals(effective, source.getEffectiveFromPatchVariantId())) {
            fail("Content corrections retain source gameplay applicability.");
        }

        return effective;
    }

    private void requireTranslationOnlyChange(ArcanaRevision revision, ArcanaContent content) {
        if (revision.getCause() == CatalogCause.TRANSLATION_UPDATE
                && !revision.getGameplay().mechanics().equals(content.mechanics())) {
            fail("Translation revisions cannot change gameplay fields.");
        }
    }

    private boolean updateObservationContext(ArcanaRevision revision, Update input) {
        boolean contextChanged = input.effectiveFromPatchVariantId() != null
                && !Objects.equals(input.effectiveFromPatchVariantId(), revision.getEffectiveFromPatchVariantId());
        if (contextChanged) {
            if (revision.getCause() != CatalogCause.DATA_BASELINE || revision.getSourceRevisionId() != null) {
                fail("Only an independent baseline draft can change its observation context.");
            }
            requireObservationContext(revision.getRulesetId(), input.effectiveFromPatchVariantId(), true);
            revision.setEffectiveFromPatchVariantId(input.effectiveFromPatchVariantId());
        }
        return contextChanged;
    }

    private ArcanaIdentity lockIdentity(UUID id) {
        return identities.lockById(id).orElseThrow(
                () -> new ApiException(ArcanaErrorCode.ARCANA_NOT_FOUND, "The catalog entry was not found."));
    }

    private ArcanaRevision requireEditableDraft(UUID id, UUID revisionId, long expected) {
        var revision = queries.revision(id, revisionId);
        if (revision.getState() != RevisionState.DRAFT) {
            conflict("Only drafts can be edited.");
        }
        if (revision.getVersion() != expected) {
            throw new ApiException(ArcanaErrorCode.ARCANA_CONFLICT, "The draft has changed.",
                    Map.of("currentVersion", revision.getVersion()));
        }
        return revision;
    }

    private ArcanaRevision newDraft(ArcanaIdentity owner, UUID ruleset, UUID source, CatalogCause cause,
            UUID effective) {
        var history = revisions.findByOwnerIdOrderByRevisionNoDesc(owner.getId());
        if (history.stream()
                .anyMatch(revision -> revision.getRulesetId().equals(ruleset)
                        && revision.getState() == RevisionState.DRAFT)) {
            conflict("A draft already exists for the ruleset.");
        }

        var actor = actors.require();
        var revision = new ArcanaRevision();
        revision.setId(UUID.randomUUID());
        revision.setOwnerId(owner.getId());
        revision.setRulesetId(ruleset);
        revision.setRevisionNo(history.stream().filter(v -> v.getRulesetId().equals(ruleset))
                .mapToLong(ArcanaRevision::getRevisionNo).max().orElse(0) + 1);
        revision.setState(RevisionState.DRAFT);
        revision.setVersion(1);
        revision.setCause(cause);
        revision.setSourceRevisionId(source);
        revision.setEffectiveFromPatchVariantId(effective);
        revision.setCreatedAt(clock.instant());
        revision.setUpdatedAt(clock.instant());
        revision.setCreatedByIssuer(actor.issuer());
        revision.setCreatedBySubject(actor.subject());
        revision.setUpdatedByIssuer(actor.issuer());
        revision.setUpdatedBySubject(actor.subject());
        return revision;
    }

    private void requireObservationContext(UUID ruleset, UUID effective, boolean publication) {
        contexts.requireRuleset(ruleset);
        if (effective == null) {
            if (publication) {
                fail("A patch observation context is required before publication.");
            }
            return;
        }
        var variant = contexts.variant(effective);
        if (!variant.rulesetId().equals(ruleset) || publication && !variant.published()) {
            fail("The patch must belong to the ruleset and be published first.");
        }
    }

    private long patchOrdinal(ArcanaRevision revision) {
        return patchOrdinal(revision.getEffectiveFromPatchVariantId());
    }

    private long patchOrdinal(UUID id) {
        return GameplayContexts.rulesetOrdinal(contexts, id);
    }

    private void advanceVersion(ArcanaRevision revision) {
        var actor = actors.require();
        revision.setVersion(revision.getVersion() + 1);
        revision.setUpdatedAt(clock.instant());
        revision.setUpdatedByIssuer(actor.issuer());
        revision.setUpdatedBySubject(actor.subject());
    }

    private void recordAuditEvent(String action, ArcanaIdentity owner, ArcanaRevision revision, String note) {
        audit.record(new AuditEntry(actors.require(), "ARCANA_" + action, CatalogAggregates.ARCANA, owner.getId(),
                revision.getId(),
                revision.getVersion() == 1 ? null : revision.getVersion() - 1, revision.getVersion(), note, Map.of()));
    }

    private static void fail(String message) {
        throw new ApiException(ArcanaErrorCode.ARCANA_INVALID_CONTENT, message);
    }

    private static void conflict(String message) {
        throw new ApiException(ArcanaErrorCode.ARCANA_CONFLICT, message);
    }

    private ArcanaIdentity createIdentity(String code) {
        var actor = actors.require();
        var owner = new ArcanaIdentity();
        owner.setId(UUID.randomUUID());
        owner.setCode(code);
        owner.setCreatedAt(clock.instant());
        owner.setCreatedByIssuer(actor.issuer());
        owner.setCreatedBySubject(actor.subject());
        identities.saveAndFlush(owner);
        return owner;
    }

    private void publishRevision(ArcanaRevision revision) {
        revision.setPublicationSequence(revisions.findByOwnerIdOrderByRevisionNoDesc(revision.getOwnerId()).stream()
                .filter(v -> v.getRulesetId().equals(revision.getRulesetId()))
                .map(ArcanaRevision::getPublicationSequence).filter(Objects::nonNull).mapToLong(Long::longValue).max()
                .orElse(0) + 1);
        revision.setState(RevisionState.PUBLISHED);
        revision.setPublishedAt(clock.instant());
        advanceVersion(revision);
        if (revision.getCause().gameplay()) {
            dataReviews.markDirty(revision.getEffectiveFromPatchVariantId());
        }
    }
}
