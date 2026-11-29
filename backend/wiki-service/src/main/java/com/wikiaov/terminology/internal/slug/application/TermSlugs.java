package com.wikiaov.terminology.internal.slug.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.CatalogSlugs;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.PublicSlugs.Change;
import com.wikiaov.terminology.internal.application.ReferenceErrorCode;
import com.wikiaov.terminology.internal.settings.persistence.ReferenceConfigurationRepository;
import com.wikiaov.terminology.internal.settings.persistence.entity.ReferenceConfiguration;
import com.wikiaov.terminology.internal.slug.persistence.TermSlugRepository;
import com.wikiaov.terminology.internal.slug.persistence.entity.TermSlug;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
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
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

/**
 * The public slugs of glossary terms (owner decision 2026-11-28): every term the Wiki glossary lists has one current
 * slug per Wiki locale where it has a candidate. The fill gives vi-VN the reference key when it is a valid slug, else
 * the folded Vietnamese name, and every other Wiki locale the folded name in that locale unless it folds like the
 * Vietnamese name. A term is named by its reference key throughout: its entry is stored again with a new id on every
 * settings save, and its slugs outlive the entry. After that a slug changes only when an editor sets another one,
 * never when the term is renamed.
 */
@Service
@Transactional(readOnly = true)
public class TermSlugs implements PublicSlugSource {
    /** The reference entry kind of a glossary term. */
    public static final String TERM_KIND = "term";

    private static final Actor FILL = new Actor(PublicSlugs.FILL_ISSUER, PublicSlugs.FILL_SUBJECT,
            ActorType.SERVICE, null, Set.of());

    private final TermSlugRepository slugs;
    private final ReferenceConfigurationRepository configurations;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;
    private final TransactionOperations transactions;

    public TermSlugs(TermSlugRepository slugs, ReferenceConfigurationRepository configurations, CurrentActor actors,
            AuditLog audit, Clock clock, TransactionOperations transactions) {
        this.slugs = slugs;
        this.configurations = configurations;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
        this.transactions = transactions;
    }

    /**
     * Gives each of these terms that the glossary lists a slug in every Wiki locale where it has none yet and has a
     * candidate. A slug already stored is never changed, so running it again changes nothing. It runs in the caller's
     * transaction right after a settings save.
     *
     * @return how many slugs were stored
     */
    @Transactional
    public int ensureMissing(Collection<String> referenceKeys) {
        if (referenceKeys.isEmpty()) {
            return 0;
        }

        var wanted = Set.copyOf(referenceKeys);
        return fill(slugs.glossaryKeys(TERM_KIND).stream().filter(wanted::contains).toList());
    }

    /** {@link #ensureMissing} for every term; the service runs it once at startup. */
    @Transactional
    public int ensureMissingForAll() {
        return fill(slugs.glossaryKeys(TERM_KIND));
    }

    /**
     * Refuses a term key the settings do not have yet when another term holds it as a slug, current or retired, in any
     * locale: a key reaches its term in every locale, so it would lead to two terms. A term added again keeps its own
     * slugs, and a key the settings already have is left alone, so a save never fails over an existing entry. It runs
     * in the caller's transaction before a settings save replaces the entries.
     */
    public void requireNewKeysFree(Collection<String> referenceKeys) {
        var existing = Set.copyOf(slugs.referenceKeys(TERM_KIND));
        for (String key : referenceKeys) {
            if (existing.contains(key)) {
                continue;
            }
            var holder = slugs.findBySlug(key).stream().map(TermSlug::getReferenceKey)
                    .filter(other -> !other.equals(key)).findFirst();
            if (holder.isPresent()) {
                throw new ApiException(ReferenceErrorCode.REFERENCE_INVALID_SETTINGS,
                        "A new term key is another term's public slug.",
                        Map.of("referenceKey", key, "takenBy", holder.get()));
            }
        }
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public PublicSlugs.View view(String referenceKey) {
        requireTerm(referenceKey);
        return viewOf(slugs.findByReferenceKeyOrderByCreatedAtAscIdAsc(referenceKey));
    }

    /**
     * Makes {@code slug} the term's current slug in {@code locale}. The current slug is retired and keeps leading to
     * the term; a retired slug of the same term is revived instead of stored again.
     */
    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PublicSlugs.View change(String referenceKey, String locale, SetSlugCommand input) {
        String slug = input.slug();
        if (!CatalogLocales.WIKI_LOCALES.contains(locale)) {
            throw new ApiException(ReferenceErrorCode.REFERENCE_INVALID_LOCALE,
                    "Glossary terms have slugs only in the Wiki locales.");
        }
        var violation = CatalogSlugs.check(slug);
        if (violation.isPresent()) {
            throw new ApiException(ReferenceErrorCode.REFERENCE_SLUG_INVALID, "The slug is not a valid public slug.",
                    Map.of("violation", violation.get().name()));
        }

        try {
            return Objects.requireNonNull(transactions.execute(status -> attempt(referenceKey, locale, slug)));
        } catch (DataIntegrityViolationException clash) {
            // A fill or another change committed a clashing row after the checks and aborted the write. The
            // second attempt sees that row: it names the term holding the slug, or retires a slug the fill has
            // just given this term like any other current slug.
            try {
                return Objects.requireNonNull(transactions.execute(status -> attempt(referenceKey, locale, slug)));
            } catch (DataIntegrityViolationException again) {
                throw taken(locale, slug, null);
            }
        }
    }

    /** One attempt at {@link #change}, in a transaction of its own. */
    private PublicSlugs.View attempt(String referenceKey, String locale, String slug) {
        // The settings row serialises every change of the reference entries, which a save stores again.
        configurations.lockById(ReferenceConfiguration.ID)
                .orElseThrow(() -> new IllegalStateException("The reference settings row is missing."));
        requireTerm(referenceKey);
        if (!slugs.glossaryKeys(TERM_KIND).contains(referenceKey)) {
            throw new ApiException(ReferenceErrorCode.REFERENCE_INVALID_SETTINGS,
                    "Only a term the Wiki glossary lists has public slugs.");
        }
        var rows = slugs.findByReferenceKeyOrderByCreatedAtAscIdAsc(referenceKey);
        var change = PublicSlugs.change(rows.stream().map(TermSlug::row).toList(), locale, slug);
        if (change == Change.UNCHANGED) {
            return viewOf(rows);
        }
        var holder = claims(slugs.findAll()).holder(locale, slug, referenceKey);
        if (holder.isPresent()) {
            throw taken(locale, slug, holder.get());
        }

        var actor = actors.require();
        var current = rows.stream().filter(row -> row.getLocale().equals(locale) && row.isCurrent()).findFirst()
                .orElse(null);
        write(referenceKey, locale, slug, change, rows, current, actor);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("kind", PublicSlugs.TERM);
        metadata.put("referenceKey", referenceKey);
        metadata.put("locale", locale);
        metadata.put("slug", slug);
        metadata.put("change", change.name());
        if (current != null) {
            metadata.put("previous", current.getSlug());
        }
        // A term has no id of its own, so the entry names the reference settings it belongs to.
        audit.record(new AuditEntry(actor, "REFERENCE_SLUG_CHANGED", CatalogAggregates.PUBLIC_SLUG,
                ReferenceConfiguration.ID, null, null, null, null, metadata));

        return viewOf(slugs.findByReferenceKeyOrderByCreatedAtAscIdAsc(referenceKey));
    }

    @Override
    public List<PublicSlugs.Entry> publicSlugs() {
        var owners = slugs.glossaryKeys(TERM_KIND);
        if (owners.isEmpty()) {
            return List.of();
        }

        var rows = slugs.findByReferenceKeyIn(owners).stream().collect(Collectors.groupingBy(
                TermSlug::getReferenceKey, Collectors.mapping(TermSlug::row, Collectors.toList())));

        return owners.stream().distinct()
                .map(key -> PublicSlugs.entry(PublicSlugs.TERM, null, key, rows.getOrDefault(key, List.of()),
                        List.of()))
                .toList();
    }

    /** {@code owners} in the editors' order, so the term listed first keeps the plain slug when names fold alike. */
    private int fill(List<String> owners) {
        var terms = owners.stream().distinct().toList();
        if (terms.isEmpty()) {
            return 0;
        }

        var stored = slugs.findAll();
        var claims = claims(stored);
        Map<String, Set<String>> covered = new HashMap<>();
        stored.stream().filter(TermSlug::isCurrent)
                .forEach(row -> covered.computeIfAbsent(row.getReferenceKey(), ignored -> new HashSet<>())
                        .add(row.getLocale()));
        var names = names(terms);

        Instant now = clock.instant();
        int created = 0;
        for (String term : terms) {
            var own = names.getOrDefault(term, Map.of());
            for (String locale : CatalogLocales.WIKI_LOCALES) {
                String base = covered.getOrDefault(term, Set.of()).contains(locale)
                        ? null
                        : candidate(term, locale, own);
                if (base != null) {
                    String slug = claims.claim(locale, base, term);
                    created += slugs.insertIfFree(UUID.randomUUID(), term, locale, slug, now,
                            FILL.issuer(), FILL.subject());
                }
            }
        }

        if (created > 0) {
            audit.record(new AuditEntry(FILL, "REFERENCE_SLUGS_FILLED", CatalogAggregates.PUBLIC_SLUG,
                    PublicSlugs.FILL_AUDIT_ID, null, null, null, null,
                    Map.of("kind", PublicSlugs.TERM, "created", created)));
        }

        return created;
    }

    /**
     * vi-VN: the reference key when it is a valid slug, else the folded Vietnamese name; every other Wiki locale: the
     * folded name in that locale, unless it folds like the Vietnamese name.
     */
    private static @Nullable String candidate(String referenceKey, String locale, Map<String, String> names) {
        Optional<String> vietnamese = CatalogSlugs.fold(names.get(CatalogLocales.DEFAULT));
        if (locale.equals(CatalogLocales.DEFAULT)) {
            return CatalogSlugs.check(referenceKey).isEmpty() ? referenceKey : vietnamese.orElse(null);
        }

        return CatalogSlugs.fold(names.get(locale))
                .filter(folded -> vietnamese.isEmpty() || !vietnamese.get().equals(folded)).orElse(null);
    }

    /** Each term's name per locale. */
    private Map<String, Map<String, String>> names(Collection<String> referenceKeys) {
        Map<String, Map<String, String>> names = new HashMap<>();
        slugs.names(TERM_KIND, referenceKeys).stream()
                .filter(row -> row.getName() != null && !row.getName().isBlank())
                .forEach(row -> names.computeIfAbsent(row.getReferenceKey(), ignored -> new HashMap<>())
                        .putIfAbsent(row.getLocale(), row.getName()));
        return names;
    }

    /** Every term slug and every term's reference key, which always leads to the term. */
    private CatalogSlugs.Claims<String> claims(List<TermSlug> stored) {
        var claims = new CatalogSlugs.Claims<String>();
        stored.forEach(row -> claims.slug(row.getLocale(), row.getSlug(), row.getReferenceKey()));
        slugs.referenceKeys(TERM_KIND).forEach(key -> claims.identifier(key, key));
        return claims;
    }

    private void requireTerm(String referenceKey) {
        if (!slugs.referenceKeys(TERM_KIND).contains(referenceKey)) {
            throw new ApiException(ReferenceErrorCode.REFERENCE_TERM_NOT_FOUND, "The glossary term was not found.");
        }
    }

    private void write(String referenceKey, String locale, String slug, Change change, List<TermSlug> rows,
            @Nullable TermSlug current, Actor actor) {
        Instant now = clock.instant();
        if (current != null) {
            current.retire(now);
        }
        // Written before the new current slug: a term has at most one current slug per locale.
        slugs.flush();
        if (change == Change.REVIVE) {
            rows.stream().filter(row -> row.getLocale().equals(locale) && row.getSlug().equals(slug))
                    .forEach(TermSlug::revive);
        } else {
            slugs.save(TermSlug.current(referenceKey, locale, slug, actor.issuer(), actor.subject(), now));
        }
        slugs.flush();
    }

    private static PublicSlugs.View viewOf(List<TermSlug> rows) {
        return PublicSlugs.view(rows.stream().map(TermSlug::row).toList());
    }

    private static ApiException taken(String locale, String slug, @Nullable String holder) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("locale", locale);
        context.put("slug", slug);
        if (holder != null) {
            context.put("takenBy", holder);
        }
        return new ApiException(ReferenceErrorCode.REFERENCE_SLUG_TAKEN, "Another term already uses this slug.",
                context);
    }
}
