package com.wikiaov.enchantment.internal.slug.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.enchantment.internal.application.EnchantmentErrorCode;
import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentIdentityRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentIdentity;
import com.wikiaov.enchantment.internal.slug.persistence.EnchantmentSlugRepository;
import com.wikiaov.enchantment.internal.slug.persistence.EnchantmentSlugRepository.Observation;
import com.wikiaov.enchantment.internal.slug.persistence.entity.EnchantmentSlug;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.ReachedPatches;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.CatalogObservation;
import com.wikiaov.platform.CatalogSlugs;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.PublicSlugs.Change;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.terminology.CatalogNameOverlays;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

/**
 * The public slugs of enchantments (owner decision 2026-11-28): every published entry has one current slug per Wiki
 * locale where it has a candidate. The fill gives vi-VN the code and every other Wiki locale the newest published name
 * in that locale, folded, else the name the reference settings lay over the entry there. A name that folds like the
 * Vietnamese name is a copy, not a translation, and gives no slug, so such an entry is reached by its code until it
 * has a real name. After that a slug changes only when an editor sets another one, never when the entry is renamed.
 * <p>
 * An entry is public, and listed in the slug index, once readers can see one of its published revisions: one of a
 * patch an open region has reached, or a baseline without a patch. A revision of a patch whose release is still
 * scheduled is not public yet. The fill still gives such an entry its slugs at publication, from the names it is
 * published with, so they are ready when the release comes due; an entry that is public takes its names only from the
 * revisions readers can see, so a name a scheduled patch brings never reaches the index early.
 */
@Service
@Transactional(readOnly = true)
public class EnchantmentSlugs implements PublicSlugSource {
    private static final Actor FILL = new Actor(PublicSlugs.FILL_ISSUER, PublicSlugs.FILL_SUBJECT,
            ActorType.SERVICE, null, Set.of());

    private final EnchantmentSlugRepository slugs;
    private final EnchantmentIdentityRepository identities;
    private final CatalogNameOverlays overlays;
    private final GameplayContexts contexts;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;
    private final TransactionOperations transactions;

    public EnchantmentSlugs(EnchantmentSlugRepository slugs, EnchantmentIdentityRepository identities,
            CatalogNameOverlays overlays,
            GameplayContexts contexts, CurrentActor actors, AuditLog audit, Clock clock,
            TransactionOperations transactions) {
        this.slugs = slugs;
        this.identities = identities;
        this.overlays = overlays;
        this.contexts = contexts;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
        this.transactions = transactions;
    }

    /**
     * Gives each of these entries that has a published revision a slug in every Wiki locale where it has none yet and
     * has a candidate. A slug already stored is never changed, so running it again changes nothing. It runs in the
     * caller's transaction right after a publication.
     *
     * @return how many slugs were stored
     */
    @Transactional
    public int ensureMissing(Collection<UUID> ids) {
        if (ids.isEmpty()) {
            return 0;
        }

        return fill(slugs.observations(RevisionState.PUBLISHED, ids));
    }

    /** {@link #ensureMissing} for every entry; the service runs it once at startup. */
    @Transactional
    public int ensureMissingForAll() {
        return fill(slugs.observations(RevisionState.PUBLISHED));
    }

    /**
     * Whether a entry holds {@code code} as a slug, current or retired, in any locale. A code reaches its entry in
     * every locale, so a new entry may not take a slug another one holds as its code.
     */
    public boolean isSlug(String code) {
        return slugs.existsBySlug(code);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public PublicSlugs.View view(UUID id) {
        identities.findById(id).orElseThrow(EnchantmentSlugs::notFound);
        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(id));
    }

    /**
     * Makes {@code slug} the entry's current slug in {@code locale}. The current slug is retired and keeps leading to
     * the entry; a retired slug of the same entry is revived instead of stored again.
     */
    @PreAuthorize("hasAuthority('enchantment:publish')")
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PublicSlugs.View change(UUID id, String locale, SetSlugCommand input) {
        String slug = input.slug();
        if (!CatalogLocales.WIKI_LOCALES.contains(locale)) {
            throw invalid("Enchantments have slugs only in the Wiki locales.");
        }
        var violation = CatalogSlugs.check(slug);
        if (violation.isPresent()) {
            throw new ApiException(EnchantmentErrorCode.ENCHANTMENT_SLUG_INVALID,
                    "The slug is not a valid public slug.",
                    Map.of("violation", violation.get().name()));
        }

        try {
            return Objects.requireNonNull(transactions.execute(status -> attempt(id, locale, slug)));
        } catch (DataIntegrityViolationException clash) {
            // A fill or another change committed a clashing row after the checks and aborted the write. The
            // second attempt sees that row: it names the entry holding the slug, or retires a slug the fill has
            // just given this entry like any other current slug.
            try {
                return Objects.requireNonNull(transactions.execute(status -> attempt(id, locale, slug)));
            } catch (DataIntegrityViolationException again) {
                throw taken(locale, slug, null);
            }
        }
    }

    /** One attempt at {@link #change}, in a transaction of its own. */
    private PublicSlugs.View attempt(UUID id, String locale, String slug) {
        identities.lockById(id).orElseThrow(EnchantmentSlugs::notFound);
        if (slugs.ownersWith(RevisionState.PUBLISHED, List.of(id)).isEmpty()) {
            throw invalid("Only a published entry has public slugs.");
        }
        var rows = slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(id);
        var change = PublicSlugs.change(rows.stream().map(EnchantmentSlug::row).toList(), locale, slug);
        if (change == Change.UNCHANGED) {
            return viewOf(rows);
        }
        var holder = claims(slugs.findAll()).holder(locale, slug, id);
        if (holder.isPresent()) {
            throw taken(locale, slug, identities.findById(holder.get()).map(EnchantmentIdentity::getCode).orElse(null));
        }

        var actor = actors.require();
        var current = rows.stream().filter(row -> row.getLocale().equals(locale) && row.isCurrent()).findFirst()
                .orElse(null);
        write(id, locale, slug, change, rows, current, actor);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("kind", PublicSlugs.ENCHANTMENT);
        metadata.put("locale", locale);
        metadata.put("slug", slug);
        metadata.put("change", change.name());
        if (current != null) {
            metadata.put("previous", current.getSlug());
        }
        audit.record(
                new AuditEntry(actor, "ENCHANTMENT_SLUG_CHANGED", CatalogAggregates.PUBLIC_SLUG, id, null, null, null,
                        null, metadata));

        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(id));
    }

    /** The entries readers can see now: an entry whose only published revisions are scheduled is left out. */
    @Override
    public List<PublicSlugs.Entry> publicSlugs() {
        var owners = released(slugs.observations(RevisionState.PUBLISHED)).keySet();
        if (owners.isEmpty()) {
            return List.of();
        }

        var rows = slugs.findByOwnerIdIn(owners).stream().collect(Collectors.groupingBy(EnchantmentSlug::getOwnerId,
                Collectors.mapping(EnchantmentSlug::row, Collectors.toList())));

        return identities.findAllById(owners).stream()
                .map(entry -> PublicSlugs.entry(PublicSlugs.ENCHANTMENT, entry.getId(), entry.getCode(),
                        rows.getOrDefault(entry.getId(), List.of()), List.of()))
                .toList();
    }

    private int fill(List<Observation> published) {
        var owners = published.stream().map(Observation::getOwnerId).distinct().toList();
        if (owners.isEmpty()) {
            return 0;
        }

        var stored = slugs.findAll();
        var claims = claims(stored);
        Map<UUID, Set<String>> covered = new HashMap<>();
        stored.stream().filter(EnchantmentSlug::isCurrent)
                .forEach(row -> covered.computeIfAbsent(row.getOwnerId(), ignored -> new HashSet<>())
                        .add(row.getLocale()));
        var names = names(owners, released(published));
        Map<String, Map<UUID, String>> overlaid = new HashMap<>();
        CatalogLocales.WIKI_LOCALES.stream().filter(locale -> !locale.equals(CatalogLocales.DEFAULT))
                .forEach(locale -> overlaid.put(locale, overlays.names(PublicSlugs.ENCHANTMENT, locale)));
        // The entry created first keeps the plain slug when two names fold alike.
        var entries = identities.findAllById(owners).stream()
                .sorted(Comparator.comparing(EnchantmentIdentity::getCreatedAt)
                        .thenComparing(EnchantmentIdentity::getCode))
                .toList();

        Instant now = clock.instant();
        int created = 0;
        for (var entry : entries) {
            var own = names.getOrDefault(entry.getId(), Map.of());
            for (String locale : CatalogLocales.WIKI_LOCALES) {
                String base = covered.getOrDefault(entry.getId(), Set.of()).contains(locale)
                        ? null
                        : candidate(entry, locale, own,
                                overlaid.getOrDefault(locale, Map.of()).get(entry.getId()));
                if (base != null) {
                    String slug = claims.claim(locale, base, entry.getId());
                    created += slugs.insertIfFree(UUID.randomUUID(), entry.getId(), locale, slug, now,
                            FILL.issuer(), FILL.subject());
                }
            }
        }

        if (created > 0) {
            audit.record(new AuditEntry(FILL, "ENCHANTMENT_SLUGS_FILLED", CatalogAggregates.PUBLIC_SLUG,
                    PublicSlugs.FILL_AUDIT_ID, null, null, null, null,
                    Map.of("kind", PublicSlugs.ENCHANTMENT, "created", created)));
        }

        return created;
    }

    /**
     * vi-VN: the code, else the folded Vietnamese name when the code breaks the slug rules; every other Wiki locale:
     * the published name in that locale, else the overlay name, folded, unless it folds like the Vietnamese name.
     */
    private static @Nullable String candidate(EnchantmentIdentity entry, String locale, Map<String, String> names,
            @Nullable String overlayName) {
        if (locale.equals(CatalogLocales.DEFAULT)) {
            return CatalogSlugs.check(entry.getCode()).isEmpty()
                    ? entry.getCode()
                    : CatalogSlugs.fold(names.get(locale)).orElse(null);
        }

        Optional<String> vietnamese = CatalogSlugs.fold(names.get(CatalogLocales.DEFAULT));
        return Stream.of(names.get(locale), overlayName).map(CatalogSlugs::fold).flatMap(Optional::stream)
                .filter(folded -> vietnamese.isEmpty() || !vietnamese.get().equals(folded)).findFirst().orElse(null);
    }

    /**
     * The name of each entry's newest published revision that has one, per Wiki locale. A public entry takes only the
     * revisions readers can see; an entry that is not public yet takes the revisions it is published with.
     *
     * @param released the revisions readers can see, by entry
     */
    private Map<UUID, Map<String, String>> names(Collection<UUID> ids, Map<UUID, Set<UUID>> released) {
        Map<UUID, Map<String, String>> names = new HashMap<>();
        slugs.names(RevisionState.PUBLISHED, CatalogLocales.WIKI_LOCALES, ids).stream()
                .filter(row -> row.getName() != null && !row.getName().isBlank())
                .filter(row -> !released.containsKey(row.getOwnerId())
                        || released.get(row.getOwnerId()).contains(row.getRevisionId()))
                .forEach(row -> names.computeIfAbsent(row.getOwnerId(), ignored -> new HashMap<>())
                        .putIfAbsent(row.getLocale(), row.getName()));
        return names;
    }

    /**
     * The published revisions readers can see now or saw at an earlier patch, by entry: those of a patch an open
     * region of their ruleset has reached, and the baselines without a patch. A revision of a scheduled patch, and an
     * unscoped revision that is not a baseline, is not shown to readers (ADR-016), so it is left out.
     */
    private Map<UUID, Set<UUID>> released(List<Observation> published) {
        var reached = ReachedPatches.at(contexts, clock.instant());
        Map<UUID, Set<UUID>> released = new HashMap<>();
        published.stream()
                .filter(revision -> revision.getPatchVariantId() != null || CatalogObservation
                        .isUnscopedBaseline(revision.getCause(), revision.getSourceRevisionId(), null))
                .filter(revision -> reached.reached(revision.getRulesetId(), revision.getPatchVariantId()))
                .forEach(revision -> released.computeIfAbsent(revision.getOwnerId(), ignored -> new HashSet<>())
                        .add(revision.getRevisionId()));
        return released;
    }

    /** Every slug of this kind and every code an entry is reached by. */
    private CatalogSlugs.Claims<UUID> claims(List<EnchantmentSlug> stored) {
        var claims = new CatalogSlugs.Claims<UUID>();
        stored.forEach(row -> claims.slug(row.getLocale(), row.getSlug(), row.getOwnerId()));
        slugs.codes().forEach(code -> claims.identifier(code.getIdentifier(), code.getOwnerId()));
        return claims;
    }

    private void write(UUID id, String locale, String slug, Change change, List<EnchantmentSlug> rows,
            @Nullable EnchantmentSlug current, Actor actor) {
        Instant now = clock.instant();
        if (current != null) {
            current.retire(now);
        }
        // Written before the new current slug: an entry has at most one current slug per locale.
        slugs.flush();
        if (change == Change.REVIVE) {
            rows.stream().filter(row -> row.getLocale().equals(locale) && row.getSlug().equals(slug))
                    .forEach(EnchantmentSlug::revive);
        } else {
            slugs.save(EnchantmentSlug.current(id, locale, slug, actor.issuer(), actor.subject(), now));
        }
        slugs.flush();
    }

    private static PublicSlugs.View viewOf(List<EnchantmentSlug> rows) {
        return PublicSlugs.view(rows.stream().map(EnchantmentSlug::row).toList());
    }

    private static ApiException notFound() {
        return new ApiException(EnchantmentErrorCode.ENCHANTMENT_NOT_FOUND, "The catalog entry was not found.");
    }

    private static ApiException invalid(String message) {
        return new ApiException(EnchantmentErrorCode.ENCHANTMENT_INVALID_CONTENT, message);
    }

    private static ApiException taken(String locale, String slug, @Nullable String holderCode) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("locale", locale);
        context.put("slug", slug);
        if (holderCode != null) {
            context.put("takenBy", holderCode);
        }
        return new ApiException(EnchantmentErrorCode.ENCHANTMENT_SLUG_TAKEN, "Another entry already uses this slug.",
                context);
    }
}
