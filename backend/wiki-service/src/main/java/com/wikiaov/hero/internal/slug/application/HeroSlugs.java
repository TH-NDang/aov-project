package com.wikiaov.hero.internal.slug.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.slug.persistence.HeroSlugRepository;
import com.wikiaov.hero.internal.slug.persistence.HeroSlugRepository.Identifier;
import com.wikiaov.hero.internal.slug.persistence.HeroSlugRepository.Observation;
import com.wikiaov.hero.internal.slug.persistence.entity.HeroSlug;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.ReachedPatches;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.CatalogSlugs;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.PublicSlugs.Change;
import com.wikiaov.platform.RevisionState;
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
 * The public slugs of heroes (owner decision 2026-11-28): every published hero that is not a form has one current
 * slug per Wiki locale. The fill gives vi-VN the newest published Vietnamese profile name, folded, and en-US the code
 * (ADR-010); after that a slug changes only when an editor sets another one, never when the hero is renamed. A form's
 * page is its holder's slug followed by the form key (ADR-024), so a form has no slug of its own.
 * <p>
 * A hero is public, and listed in the slug index, once readers can see one of its published revisions: one of a patch
 * an open region of its ruleset has reached, or one without a patch. A revision of a patch whose release is still
 * scheduled is not public yet. The fill still gives a hero that has only such revisions its slugs at publication, from
 * the name it is published with, so they are ready when the release comes due; a public hero takes its name only from
 * the revisions readers can see, so a name a scheduled patch brings never reaches the index early.
 */
@Service
@Transactional(readOnly = true)
public class HeroSlugs implements PublicSlugSource {
    private static final Actor FILL = new Actor(PublicSlugs.FILL_ISSUER, PublicSlugs.FILL_SUBJECT,
            ActorType.SERVICE, null, Set.of());

    private final HeroSlugRepository slugs;
    private final HeroStore store;
    private final HeroForms forms;
    private final GameplayContexts contexts;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;
    private final TransactionOperations transactions;

    public HeroSlugs(HeroSlugRepository slugs, HeroStore store, HeroForms forms, GameplayContexts contexts,
            CurrentActor actors, AuditLog audit, Clock clock, TransactionOperations transactions) {
        this.slugs = slugs;
        this.store = store;
        this.forms = forms;
        this.contexts = contexts;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
        this.transactions = transactions;
    }

    /**
     * Gives each of these heroes that has a published revision, other than a form, a slug in every Wiki locale where
     * it has none yet. A slug already stored is never changed, so running it again changes nothing. It runs in the
     * caller's transaction right after a publication.
     *
     * @return how many slugs were stored
     */
    @Transactional
    public int ensureMissing(Collection<UUID> heroIds) {
        if (heroIds.isEmpty()) {
            return 0;
        }

        return fill(slugs.observations(RevisionState.PUBLISHED, heroIds));
    }

    /** {@link #ensureMissing} for every hero; the service runs it once at startup. */
    @Transactional
    public int ensureMissingForAll() {
        return fill(slugs.observations(RevisionState.PUBLISHED));
    }

    /**
     * Whether a hero holds {@code code} as a slug, current or retired, in any locale. A code reaches its hero in
     * every locale, so a new hero may not take a slug another one holds as its code.
     */
    public boolean isSlug(String code) {
        return slugs.existsBySlug(code);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public PublicSlugs.View view(UUID heroId) {
        store.requireHero(heroId);
        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(heroId));
    }

    /**
     * Makes {@code slug} the hero's current slug in {@code locale}. The current slug is retired and keeps leading to
     * the hero; a retired slug of the same hero is revived instead of stored again.
     */
    @PreAuthorize("hasAuthority('hero:publish')")
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PublicSlugs.View change(UUID heroId, String locale, SetSlugCommand input) {
        String slug = input.slug();
        if (!CatalogLocales.WIKI_LOCALES.contains(locale)) {
            throw HeroValidation.invalid("Heroes have slugs only in the Wiki locales.");
        }
        var violation = CatalogSlugs.check(slug);
        if (violation.isPresent()) {
            throw new ApiException(HeroErrorCode.HERO_SLUG_INVALID, "The slug is not a valid public slug.",
                    Map.of("violation", violation.get().name()));
        }

        try {
            return Objects.requireNonNull(transactions.execute(status -> attempt(heroId, locale, slug)));
        } catch (DataIntegrityViolationException clash) {
            // A fill or another change committed a clashing row after the checks and aborted the write. The
            // second attempt sees that row: it names the hero holding the slug, or retires a slug the fill has
            // just given this hero like any other current slug.
            try {
                return Objects.requireNonNull(transactions.execute(status -> attempt(heroId, locale, slug)));
            } catch (DataIntegrityViolationException again) {
                throw taken(locale, slug, null);
            }
        }
    }

    /** One attempt at {@link #change}, in a transaction of its own. */
    private PublicSlugs.View attempt(UUID heroId, String locale, String slug) {
        store.lockHero(heroId);
        requireOwnSlugs(heroId);
        var rows = slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(heroId);
        var change = PublicSlugs.change(rows.stream().map(HeroSlug::row).toList(), locale, slug);
        if (change == Change.UNCHANGED) {
            return viewOf(rows);
        }
        var holder = claims(slugs.findAll()).holder(locale, slug, heroId);
        if (holder.isPresent()) {
            throw taken(locale, slug, store.requireHero(holder.get()).getCode());
        }

        var actor = actors.require();
        var current = rows.stream().filter(row -> row.getLocale().equals(locale) && row.isCurrent()).findFirst()
                .orElse(null);
        write(heroId, locale, slug, change, rows, current, actor);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("kind", PublicSlugs.HERO);
        metadata.put("locale", locale);
        metadata.put("slug", slug);
        metadata.put("change", change.name());
        if (current != null) {
            metadata.put("previous", current.getSlug());
        }
        audit.record(new AuditEntry(actor, "HERO_SLUG_CHANGED", CatalogAggregates.PUBLIC_SLUG, heroId, null, null,
                null, null, metadata));

        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(heroId));
    }

    /** The heroes readers can see now: a hero whose only published revisions are scheduled is left out. */
    @Override
    public List<PublicSlugs.Entry> publicSlugs() {
        var owners = owners(released(slugs.observations(RevisionState.PUBLISHED)).keySet());
        if (owners.isEmpty()) {
            return List.of();
        }

        var rows = slugs.findByOwnerIdIn(owners).stream().collect(Collectors.groupingBy(HeroSlug::getOwnerId,
                Collectors.mapping(HeroSlug::row, Collectors.toList())));
        var legacyCodes = slugs.legacyCodes().stream().collect(Collectors.groupingBy(Identifier::getHeroId,
                Collectors.mapping(Identifier::getIdentifier, Collectors.toList())));

        return store.heroes(owners).stream()
                .map(hero -> PublicSlugs.entry(PublicSlugs.HERO, hero.getId(), hero.getCode(),
                        rows.getOrDefault(hero.getId(), List.of()), legacyCodes.getOrDefault(hero.getId(), List.of())))
                .toList();
    }

    private int fill(List<Observation> published) {
        var owners = owners(published.stream().map(Observation::getHeroId).toList());
        if (owners.isEmpty()) {
            return 0;
        }

        var stored = slugs.findAll();
        var claims = claims(stored);
        Map<UUID, Set<String>> covered = new HashMap<>();
        stored.stream().filter(HeroSlug::isCurrent)
                .forEach(row -> covered.computeIfAbsent(row.getOwnerId(), ignored -> new HashSet<>())
                        .add(row.getLocale()));
        var names = vietnameseNames(owners, released(published));
        // The hero created first keeps the plain slug when two names fold alike.
        var heroes = store.heroes(owners).stream()
                .sorted(Comparator.comparing(HeroIdentity::getCreatedAt).thenComparing(HeroIdentity::getCode))
                .toList();

        Instant now = clock.instant();
        int created = 0;
        for (var hero : heroes) {
            for (String locale : CatalogLocales.WIKI_LOCALES) {
                String base = covered.getOrDefault(hero.getId(), Set.of()).contains(locale)
                        ? null
                        : candidate(hero, locale, names.get(hero.getId()));
                if (base != null) {
                    String slug = claims.claim(locale, base, hero.getId());
                    created += slugs.insertIfFree(UUID.randomUUID(), hero.getId(), locale, slug, now, FILL.issuer(),
                            FILL.subject());
                }
            }
        }

        if (created > 0) {
            audit.record(new AuditEntry(FILL, "HERO_SLUGS_FILLED", CatalogAggregates.PUBLIC_SLUG,
                    PublicSlugs.FILL_AUDIT_ID, null, null, null, null,
                    Map.of("kind", PublicSlugs.HERO, "created", created)));
        }

        return created;
    }

    /** vi-VN: the folded Vietnamese name, else the code; every other Wiki locale: the code (ADR-010). */
    private static @Nullable String candidate(HeroIdentity hero, String locale, @Nullable String vietnameseName) {
        if (locale.equals(CatalogLocales.DEFAULT)) {
            var folded = CatalogSlugs.fold(vietnameseName);
            if (folded.isPresent()) {
                return folded.get();
            }
        }
        return CatalogSlugs.check(hero.getCode()).isEmpty() ? hero.getCode() : null;
    }

    /**
     * The name of each hero's newest published profile that has a Vietnamese translation. A public hero takes only the
     * revisions readers can see; a hero that is not public yet takes the revisions it is published with.
     *
     * @param released the revisions readers can see, by hero
     */
    private Map<UUID, String> vietnameseNames(Collection<UUID> heroIds, Map<UUID, Set<UUID>> released) {
        Map<UUID, String> names = new HashMap<>();
        slugs.profileNames(RevisionState.PUBLISHED, CatalogLocales.DEFAULT, heroIds).stream()
                .filter(row -> !released.containsKey(row.getHeroId())
                        || released.get(row.getHeroId()).contains(row.getRevisionId()))
                .forEach(row -> names.putIfAbsent(row.getHeroId(), row.getName()));
        return names;
    }

    /**
     * The published revisions readers can see now or saw at an earlier patch, by hero: those of a patch an open region
     * of their ruleset has reached, and those without a patch. A revision of a scheduled patch is left out (ADR-016).
     */
    private Map<UUID, Set<UUID>> released(List<Observation> published) {
        var reached = ReachedPatches.at(contexts, clock.instant());
        Map<UUID, Set<UUID>> released = new HashMap<>();
        published.stream().filter(revision -> reached.reached(revision.getRulesetId(), revision.getPatchVariantId()))
                .forEach(revision -> released.computeIfAbsent(revision.getHeroId(), ignored -> new HashSet<>())
                        .add(revision.getRevisionId()));
        return released;
    }

    /** The heroes among {@code heroIds} that have slugs: every hero but a form. */
    private List<UUID> owners(Collection<UUID> heroIds) {
        if (heroIds.isEmpty()) {
            return List.of();
        }

        var structure = forms.structure();
        return heroIds.stream().distinct().filter(id -> !structure.isForm(id)).toList();
    }

    /** Every hero slug and every code and legacy code a hero is reached by. */
    private CatalogSlugs.Claims<UUID> claims(List<HeroSlug> stored) {
        var claims = new CatalogSlugs.Claims<UUID>();
        stored.forEach(row -> claims.slug(row.getLocale(), row.getSlug(), row.getOwnerId()));
        slugs.codes().forEach(code -> claims.identifier(code.getIdentifier(), code.getHeroId()));
        slugs.legacyCodes().forEach(code -> claims.identifier(code.getIdentifier(), code.getHeroId()));
        return claims;
    }

    private void requireOwnSlugs(UUID heroId) {
        if (forms.structure().isForm(heroId)) {
            throw HeroValidation.invalid("A hero form has no slug of its own; its page uses the holding hero's slug.");
        }
        if (slugs.heroesWith(RevisionState.PUBLISHED, List.of(heroId)).isEmpty()) {
            throw HeroValidation.invalid("Only a published hero has public slugs.");
        }
    }

    private void write(UUID heroId, String locale, String slug, Change change, List<HeroSlug> rows,
            @Nullable HeroSlug current, Actor actor) {
        Instant now = clock.instant();
        if (current != null) {
            current.retire(now);
        }
        // Written before the new current slug: a hero has at most one current slug per locale.
        slugs.flush();
        if (change == Change.REVIVE) {
            rows.stream().filter(row -> row.getLocale().equals(locale) && row.getSlug().equals(slug))
                    .forEach(HeroSlug::revive);
        } else {
            slugs.save(HeroSlug.current(heroId, locale, slug, actor.issuer(), actor.subject(), now));
        }
        slugs.flush();
    }

    private static PublicSlugs.View viewOf(List<HeroSlug> rows) {
        return PublicSlugs.view(rows.stream().map(HeroSlug::row).toList());
    }

    private static ApiException taken(String locale, String slug, @Nullable String holderCode) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("locale", locale);
        context.put("slug", slug);
        if (holderCode != null) {
            context.put("takenBy", holderCode);
        }
        return new ApiException(HeroErrorCode.HERO_SLUG_TAKEN, "Another hero already uses this slug.", context);
    }
}
