package com.wikiaov.spell.internal.catalog.application;

import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.patch.CatalogPatchScope;
import com.wikiaov.patch.CatalogReadScope;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogChanges;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.CatalogObservation;
import com.wikiaov.platform.CatalogSnapshots;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.RemovedCatalogEntry;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.spell.internal.application.SpellErrorCode;
import com.wikiaov.spell.internal.application.response.SpellRemovalView;
import com.wikiaov.spell.internal.application.response.SpellView;
import com.wikiaov.spell.internal.catalog.persistence.SpellIdentityRepository;
import com.wikiaov.spell.internal.catalog.persistence.SpellRevisionRepository;
import com.wikiaov.spell.internal.catalog.persistence.SpellTranslationRepository;
import com.wikiaov.spell.internal.catalog.persistence.entity.SpellIdentity;
import com.wikiaov.spell.internal.catalog.persistence.entity.SpellRevision;
import com.wikiaov.spell.internal.catalog.persistence.entity.SpellTranslation;
import com.wikiaov.spell.internal.change.persistence.SpellPatchChangeRepository;
import com.wikiaov.spell.internal.change.persistence.SpellRemovalRepository;
import com.wikiaov.spell.internal.change.persistence.entity.SpellPatchChange;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Component;

/** Read-side snapshot selection, search, and catalog projections. */
@Component
class SpellCatalogQueries {
    private final SpellPatchChangeRepository patchChanges;
    private final SpellIdentityRepository identities;
    private final SpellRevisionRepository revisions;
    private final SpellTranslationRepository translations;
    private final SpellRemovalRepository removals;
    private final GameplayContexts contexts;
    private final Clock clock;
    private final SpellRevisionContent revisionContent;
    private final SpellContentRules contentRules;
    private final SpellPublicMedia publicMedia;

    SpellCatalogQueries(SpellPatchChangeRepository patchChanges, SpellIdentityRepository identities,
            SpellRevisionRepository revisions, SpellTranslationRepository translations, SpellRemovalRepository removals,
            GameplayContexts contexts, Clock clock, SpellRevisionContent revisionContent,
            SpellContentRules contentRules, SpellPublicMedia publicMedia) {
        this.patchChanges = patchChanges;
        this.identities = identities;
        this.revisions = revisions;
        this.translations = translations;
        this.removals = removals;
        this.contexts = contexts;
        this.clock = clock;
        this.revisionContent = revisionContent;
        this.contentRules = contentRules;
        this.publicMedia = publicMedia;
    }

    PageSlice<SpellView> list(UUID rulesetId, String locale, String q, int page, int size) {
        return list(rulesetId, locale, q, page, size, null, null);
    }

    PageSlice<SpellView> list(UUID rulesetId, String locale, String q, int page, int size,
            UUID seasonId, UUID patchVariantId) {
        return list(rulesetId, locale, q, page, size, seasonId, patchVariantId, false);
    }

    PageSlice<SpellView> list(UUID rulesetId, String locale, String q, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnchanged) {
        return list(rulesetId, locale, q, page, size, seasonId, patchVariantId, includeUnchanged, false, false);
    }

    PageSlice<SpellView> list(UUID rulesetId, String locale, String q, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnchanged, boolean includeUnscoped, boolean draftsOnly) {
        if (rulesetId != null) {
            contexts.requireRuleset(rulesetId);
        }
        String needle = q.strip().toLowerCase(Locale.ROOT);
        var candidates = activeSnapshots(rulesetId, draftsOnly);
        var scoped = snapshotsInScope(candidates, rulesetId, seasonId, patchVariantId, includeUnchanged,
                includeUnscoped);
        var selected = CatalogSnapshots.latestByOwner(scoped, this::patchOrdinal);
        var copies = translationsFor(selected);
        var owners = matchingOwners(selected, copies, needle);
        return requestedPage(owners, selected, copies, page, size);
    }

    private List<CatalogSnapshots.Snapshot<SpellRevision>> activeSnapshots(UUID rulesetId, boolean draftsOnly) {
        var records = draftsOnly
                ? revisions.findByRulesetIdAndState(rulesetId, RevisionState.DRAFT)
                : revisions.findByStateNot(RevisionState.DISCARDED);
        return records.stream()
                .filter(revision -> rulesetId == null || revision.getRulesetId().equals(rulesetId))
                .map(revision -> new CatalogSnapshots.Snapshot<>(revision.getId(), revision.getOwnerId(),
                        revision.getEffectiveFromPatchVariantId(), revision.getRevisionNo(), revision.getState(),
                        revision.getCause(), revision))
                .toList();
    }

    private List<CatalogSnapshots.Snapshot<SpellRevision>> snapshotsInScope(
            List<CatalogSnapshots.Snapshot<SpellRevision>> candidates, UUID rulesetId,
            UUID seasonId, UUID patchVariantId, boolean includeUnchanged, boolean includeUnscoped) {
        if (seasonId == null && patchVariantId == null) {
            return candidates;
        }
        var scope = CatalogPatchScope.resolve(contexts, rulesetId, seasonId, patchVariantId, includeUnchanged);
        if (includeUnchanged) {
            return carriedForwardSnapshots(candidates, scope, includeUnscoped);
        }
        return changedSnapshots(candidates, rulesetId, scope.selectedPatchIds());
    }

    private List<CatalogSnapshots.Snapshot<SpellRevision>> carriedForwardSnapshots(
            List<CatalogSnapshots.Snapshot<SpellRevision>> candidates, CatalogPatchScope scope,
            boolean includeUnscoped) {
        var allowed = scope.selectedPatchIds();
        var applicable = scope.applicablePatchIds();
        var changes = patchChanges.findAll().stream()
                .map(f -> new CatalogSnapshots.Change(f.getOwnerId(), f.getPatchVariantId(),
                        f.getKinds().contains(CatalogChanges.Kind.REMOVED)))
                .toList();
        return CatalogSnapshots.carriedForward(candidates, allowed, applicable, changes, this::patchOrdinal,
                includeUnscoped);

    }

    private List<CatalogSnapshots.Snapshot<SpellRevision>> changedSnapshots(
            List<CatalogSnapshots.Snapshot<SpellRevision>> candidates, UUID rulesetId, Set<UUID> allowed) {
        var explicitTargets = patchChanges.findAll().stream()
                .filter(f -> (rulesetId == null || rulesetId.equals(f.getRulesetId()))
                        && allowed.contains(f.getPatchVariantId()))
                .map(f -> f.getToRevisionId()).collect(Collectors.toSet());
        removals.findAll().stream().filter(f -> (rulesetId == null || rulesetId.equals(f.getRulesetId()))
                && allowed.contains(f.getPatchVariantId())).map(f -> f.getRevisionId())
                .forEach(explicitTargets::add);
        return CatalogSnapshots.changedAt(candidates, allowed, explicitTargets);
    }

    private Map<UUID, List<SpellTranslation>> translationsFor(Map<UUID, SpellRevision> selected) {
        return translations.findByRevisionIdIn(selected.values().stream().map(SpellRevision::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(SpellTranslation::getRevisionId));
    }

    private List<SpellIdentity> matchingOwners(Map<UUID, SpellRevision> selected,
            Map<UUID, List<SpellTranslation>> copies, String needle) {
        return identities.findAll(Sort.by("code")).stream().filter(owner -> selected.containsKey(owner.getId()))
                .filter(owner -> needle.isEmpty() || owner.getCode().contains(needle)
                        || copies.getOrDefault(selected.get(owner.getId()).getId(), List.of()).stream()
                                .anyMatch(
                                        translation -> translation.getName().toLowerCase(Locale.ROOT).contains(needle)))
                .toList();
    }

    private PageSlice<SpellView> requestedPage(List<SpellIdentity> owners, Map<UUID, SpellRevision> selected,
            Map<UUID, List<SpellTranslation>> copies, int page, int size) {
        // Paged in memory: the snapshot each entry shows comes from the revision selection rules (CatalogSnapshots)
        // and the search reads translations, so the page is cut after both; a catalog holds a few hundred entries.
        return PageSlice.of(owners, page, size).map(owner -> {
            var revision = selected.get(owner.getId());
            var copy = copies.getOrDefault(revision.getId(), List.of());
            var c = revisionContent.hydrate(revision, copy);
            return new SpellView(owner.getId(), owner.getCode(), revisionContent.revisionView(owner, revision), c,
                    contentRules.readiness(revision, c));
        });
    }

    SpellView latest(UUID id, UUID rulesetId) {
        var found = latest(identity(id), rulesetId);
        if (found == null) {
            throw new ApiException(SpellErrorCode.SPELL_NOT_FOUND, "No snapshot is available.");
        }
        return found;
    }

    SpellView read(UUID id, UUID revisionId) {
        return revisionContent.view(identity(id), revision(id, revisionId));
    }

    List<SpellView.Revision> history(UUID id) {
        var owner = identity(id);
        return revisions.findByOwnerIdOrderByRevisionNoDesc(id).stream()
                .map(revision -> revisionContent.revisionView(owner, revision)).toList();
    }

    List<MediaUsage> usages(UUID assetId) {
        var active = contexts.active(clock.instant());
        var found = revisions.findAll().stream()
                .filter(revision -> revision.getState() != RevisionState.DISCARDED
                        && contentRules.assets(revision.getGameplay()).contains(assetId))
                .toList();
        var names = usageNames(found);

        return found.stream().map(revision -> usage(revision, active).named(names.get(revision.getId()), null))
                .toList();
    }

    Map<UUID, List<MediaUsage>> allUsages() {
        var active = contexts.active(clock.instant());
        var kept = revisions.findAll().stream()
                .filter(revision -> revision.getState() != RevisionState.DISCARDED).toList();
        var names = usageNames(kept);
        Map<UUID, List<MediaUsage>> usages = new HashMap<>();

        for (var revision : kept) {
            var assets = contentRules.assets(revision.getGameplay());
            if (assets.isEmpty()) {
                continue;
            }
            var usage = usage(revision, active).named(names.get(revision.getId()), null);
            assets.forEach(asset -> usages.computeIfAbsent(asset, ignored -> new ArrayList<>()).add(usage));
        }

        return usages;
    }

    private MediaUsage usage(SpellRevision revision, List<GameplayContext> active) {
        boolean current = revision.getState() == RevisionState.PUBLISHED
                && active.stream().filter(c -> c.rulesetId().equals(revision.getRulesetId()))
                        .anyMatch(c -> current(revision.getOwnerId(), c).map(v -> v.getId().equals(revision.getId()))
                                .orElse(false));

        return new MediaUsage("SPELL", "SPELL", revision.getOwnerId(), revision.getId(), "ICON",
                revision.getState() == RevisionState.DRAFT
                        ? MediaUsageScope.DRAFT
                        : current ? MediaUsageScope.CURRENT : MediaUsageScope.HISTORICAL);
    }

    /** The name of each revision for Admin, which reads Vietnamese, falling back as a reader of that locale would. */
    private Map<UUID, String> usageNames(List<SpellRevision> found) {
        if (found.isEmpty()) {
            return Map.of();
        }

        Map<UUID, String> names = new HashMap<>();
        translations.findByRevisionIdIn(found.stream().map(SpellRevision::getId).toList()).stream()
                .sorted(CatalogLocales.preference(CatalogLocales.DEFAULT, SpellTranslation::getLocale))
                .forEach(row -> names.putIfAbsent(row.getRevisionId(), row.getName()));

        return names;
    }

    PageSlice<SpellView> published(String region, String locale, int page, int size) {
        return published(region, locale, page, size, null, null, false);
    }

    PageSlice<SpellView> published(String region, String locale, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        var scope = CatalogReadScope.resolve(contexts, region, clock.instant(), seasonId, patchVariantId,
                includeUnscoped);
        var context = scope.gameplay();
        var current = currentByOwner(context);
        var listed = identities.findAll(Sort.by("code")).stream()
                .filter(owner -> current.containsKey(owner.getId()))
                .filter(owner -> scope.allowUnscoped()
                        || current.get(owner.getId()).getEffectiveFromPatchVariantId() != null)
                .toList();

        // Paged in memory: the revision each entry shows comes from the read rules above, not from one column, and a
        // catalog holds a few hundred entries. Only the page is turned into views.
        var slice = PageSlice.of(listed, page, size)
                .map(owner -> revisionContent.publicView(owner, current.get(owner.getId()), locale));
        return slice.withItems(publicMedia.hydrate(slice.items()));
    }

    /** The revision readers see of every entry of the context's ruleset, read with one query per table. */
    private Map<UUID, SpellRevision> currentByOwner(GameplayContext context) {
        var facts = patchChanges.findByRulesetId(context.rulesetId()).stream()
                .collect(Collectors.groupingBy(SpellPatchChange::getOwnerId));
        var histories = revisions.findByRulesetIdAndState(context.rulesetId(), RevisionState.PUBLISHED).stream()
                .sorted(Comparator.comparingLong(SpellRevision::getRevisionNo).reversed())
                .collect(Collectors.groupingBy(SpellRevision::getOwnerId));

        Map<UUID, SpellRevision> current = new HashMap<>();
        histories.forEach((owner, history) -> current(facts.getOrDefault(owner, List.of()), history, context)
                .ifPresent(revision -> current.put(owner, revision)));
        return current;
    }

    SpellView publishedOne(UUID id, String region, String locale) {
        return publishedOne(id, region, locale, null, null, false);
    }

    SpellView publishedOne(UUID id, String region, String locale,
            UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        var owner = identity(id);
        var scope = CatalogReadScope.resolve(contexts, region, clock.instant(), seasonId, patchVariantId,
                includeUnscoped);
        var context = scope.gameplay();
        return current(id, context)
                .filter(revision -> scope.allowUnscoped() || revision.getEffectiveFromPatchVariantId() != null)
                .map(revision -> revisionContent.publicView(owner, revision, locale))
                .map(publicMedia::hydrate).orElseThrow(
                        () -> new ApiException(SpellErrorCode.SPELL_NOT_FOUND, "No published snapshot is available."));
    }

    Optional<SpellRevision> current(UUID id, GameplayContext context) {
        return current(patchChanges.findByOwnerId(id), revisions.findByOwnerIdOrderByRevisionNoDesc(id), context);
    }

    /**
     * The revision readers see of one entry in {@code context}, chosen from its change facts and its revisions newest
     * first; an entry removed at or before the context has none.
     */
    private Optional<SpellRevision> current(List<SpellPatchChange> facts, List<SpellRevision> history,
            GameplayContext context) {
        if (removal(facts, context).isPresent()) {
            return Optional.empty();
        }
        return shown(history, context.rulesetId(), context.rulesetOrdinal());
    }

    /** The change that took the entry out of the game by {@code context}, unless a later addition brought it back. */
    private Optional<SpellPatchChange> removal(List<SpellPatchChange> facts, GameplayContext context) {
        return facts.stream()
                .filter(f -> f.getRulesetId().equals(context.rulesetId()) && f.getKinds().stream()
                        .anyMatch(k -> k == CatalogChanges.Kind.REMOVED || k == CatalogChanges.Kind.ADDED))
                .filter(f -> contexts.variant(f.getPatchVariantId()).rulesetOrdinal() <= context.rulesetOrdinal())
                .max(Comparator.comparingLong(f -> contexts.variant(f.getPatchVariantId()).rulesetOrdinal()))
                .filter(f -> f.getKinds().contains(CatalogChanges.Kind.REMOVED));
    }

    /** The published revision of the ruleset that readers see at {@code ordinal}, whatever the change facts say. */
    private Optional<SpellRevision> shown(List<SpellRevision> history, UUID rulesetId, long ordinal) {
        return history.stream()
                .filter(revision -> revision.getState() == RevisionState.PUBLISHED
                        && (revision.getEffectiveFromPatchVariantId() != null
                                || CatalogObservation.isUnscopedBaseline(revision.getCause(),
                                        revision.getSourceRevisionId(), null)
                                        && !contentRules.archived(revision, revision.getGameplay()))
                        && revision.getRulesetId().equals(rulesetId)
                        && patchOrdinal(revision) <= ordinal)
                .max(Comparator.<SpellRevision>comparingLong(this::patchOrdinal)
                        .thenComparingLong(revision -> revision.getPublicationSequence() == null
                                ? 0
                                : revision.getPublicationSequence()));
    }

    /**
     * The entries a recorded change took out of the game by the current patch of {@code region} (ADR-065), each as
     * readers saw it at the patch that removed it.
     */
    PageSlice<RemovedCatalogEntry<SpellView>> removed(String region, String locale, int page, int size) {
        var context = CatalogReadScope.resolve(contexts, region, clock.instant(), null, null, false).gameplay();
        var facts = patchChanges.findByRulesetId(context.rulesetId()).stream()
                .collect(Collectors.groupingBy(SpellPatchChange::getOwnerId));
        var histories = revisions.findByRulesetIdAndState(context.rulesetId(), RevisionState.PUBLISHED).stream()
                .collect(Collectors.groupingBy(SpellRevision::getOwnerId));

        Map<UUID, SpellPatchChange> removals = new HashMap<>();
        Map<UUID, SpellRevision> last = new HashMap<>();
        facts.forEach((owner, ownerFacts) -> removal(ownerFacts, context).ifPresent(change -> shown(
                histories.getOrDefault(owner, List.of()), context.rulesetId(), patchOrdinal(change.getPatchVariantId()))
                .ifPresent(revision -> {
                    removals.put(owner, change);
                    last.put(owner, revision);
                })));
        var listed = identities.findAll(Sort.by("code")).stream().filter(owner -> removals.containsKey(owner.getId()))
                .toList();

        // Paged in memory like the current list: few entries leave the game, and only the page becomes views.
        var slice = PageSlice.of(listed, page, size);
        var views = publicMedia.hydrate(slice.items().stream()
                .map(owner -> revisionContent.publicView(owner, last.get(owner.getId()), locale)).toList());
        return slice.withItems(views.stream().map(view -> {
            var change = removals.get(view.id());
            return new RemovedCatalogEntry<>(view, change.getPatchVariantId(),
                    contexts.patchCode(change.getPatchVariantId()));
        }).toList());
    }

    SpellView latest(SpellIdentity owner, UUID rulesetId) {
        return revisions.findByOwnerIdOrderByRevisionNoDesc(owner.getId()).stream()
                .filter(revision -> revision.getState() != RevisionState.DISCARDED
                        && (rulesetId == null || revision.getRulesetId().equals(rulesetId)))
                .max(Comparator.<SpellRevision>comparingLong(this::patchOrdinal)
                        .thenComparingLong(SpellRevision::getRevisionNo))
                .map(revision -> revisionContent.view(owner, revision)).orElse(null);
    }

    SpellIdentity identity(UUID id) {
        return identities.findById(id).orElseThrow(
                () -> new ApiException(SpellErrorCode.SPELL_NOT_FOUND, "The catalog entry was not found."));
    }

    SpellRevision revision(UUID id, UUID revisionId) {
        return revisions.findById(revisionId).filter(revision -> revision.getOwnerId().equals(id)).orElseThrow(
                () -> new ApiException(SpellErrorCode.SPELL_REVISION_NOT_FOUND, "The revision was not found."));
    }

    long patchOrdinal(SpellRevision revision) {
        return patchOrdinal(revision.getEffectiveFromPatchVariantId());
    }

    long patchOrdinal(UUID id) {
        return GameplayContexts.rulesetOrdinal(contexts, id);
    }

    PageSlice<SpellView> archives(String region, String locale, int page, int size) {
        return archives(region, locale, page, size, null, null, false);
    }

    PageSlice<SpellView> archives(String region, String locale, int page, int size,
            UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        var scope = CatalogReadScope.resolve(contexts, region, clock.instant(), seasonId, patchVariantId,
                includeUnscoped);
        var context = scope.gameplay();
        if (!scope.allowUnscoped()) {
            return new PageSlice<>(List.of(), page, size, 0);
        }
        var published = revisions.findByRulesetIdAndState(context.rulesetId(), RevisionState.PUBLISHED);
        // Once a snapshot of a spell has a patch, its history says when it was in the game, so it leaves the archive.
        var dated = published.stream().filter(revision -> revision.getEffectiveFromPatchVariantId() != null)
                .map(SpellRevision::getOwnerId).collect(Collectors.toSet());

        Map<UUID, SpellRevision> archived = new HashMap<>();
        published.stream()
                .filter(revision -> !dated.contains(revision.getOwnerId())
                        && contentRules.archived(revision, revision.getGameplay()))
                .sorted(Comparator.comparingLong(SpellRevision::getRevisionNo).reversed())
                .forEach(revision -> archived.merge(revision.getOwnerId(), revision,
                        (kept, other) -> other.getPublicationSequence() > kept.getPublicationSequence()
                                ? other
                                : kept));
        var listed = identities.findAll(Sort.by("code")).stream().filter(owner -> archived.containsKey(owner.getId()))
                .toList();

        // Paged in memory: whether a spell is archived is read from its content, and the archive is small.
        var slice = PageSlice.of(listed, page, size)
                .map(owner -> revisionContent.publicView(owner, archived.get(owner.getId()), locale));
        return slice.withItems(publicMedia.hydrate(slice.items()));
    }

    List<SpellRemovalView> removals(UUID id, UUID rulesetId) {
        identity(id);
        contexts.requireRuleset(rulesetId);
        return removals.findBySpellIdAndRulesetIdOrderByRecordedAtDesc(id, rulesetId).stream()
                .map(SpellRemovalView::from).toList();
    }

    List<Map<String, Object>> authoringRemovals(UUID variantId, String locale) {
        contexts.variant(variantId);
        return removalChanges(variantId, locale);
    }

    List<Map<String, Object>> forVariant(UUID variantId, String locale) {
        return contexts.variant(variantId).published() ? removalChanges(variantId, locale) : List.of();
    }

    List<Map<String, Object>> removalChanges(UUID variantId, String locale) {
        return removals.findByPatchVariantIdOrderByRecordedAtDesc(variantId).stream().map(event -> {
            var owner = identity(event.getSpellId());
            var content = revisionContent.content(revision(owner.getId(), event.getRevisionId())).publicCopy(locale);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", event.getId());
            row.put("spellId", owner.getId());
            row.put("code", owner.getCode());
            row.put("name",
                    content.translations().isEmpty() ? owner.getCode() : content.translations().getFirst().name());
            row.put("iconAssetId", content.iconAssetId());
            row.put("domain", "SPELL");
            row.put("changeKind", "REMOVED");
            row.put("revisionId", event.getRevisionId());
            row.put("patchVariantId", variantId);
            row.put("sourceUrl", event.getSourceUrl());
            return row;
        }).toList();
    }
}
