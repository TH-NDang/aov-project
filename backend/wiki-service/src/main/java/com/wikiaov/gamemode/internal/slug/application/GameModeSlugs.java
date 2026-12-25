package com.wikiaov.gamemode.internal.slug.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.gamemode.internal.application.GameModeErrorCode;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRevisionRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameModeRevision;
import com.wikiaov.gamemode.internal.domain.GameModeContent;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.gamemode.internal.slug.persistence.GameModeSlugRepository;
import com.wikiaov.gamemode.internal.slug.persistence.entity.GameModeSlug;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.CatalogSlugs;
import com.wikiaov.platform.PublicSlugSource;
import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.platform.PublicSlugs.Change;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.platform.TranslationCoverage;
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
 * The public slugs of game modes (owner decision 2026-11-28): every published mode has a current vi-VN slug, its
 * code, and one from its English name once it has one (ADR-086); until then clients use the code. A slug changes only
 * when an editor sets another one.
 */
@Service
@Transactional(readOnly = true)
public class GameModeSlugs implements PublicSlugSource {
    private static final Actor FILL = new Actor(PublicSlugs.FILL_ISSUER, PublicSlugs.FILL_SUBJECT,
            ActorType.SERVICE, null, Set.of());

    private final GameModeSlugRepository slugs;
    private final GameModeRepository modes;
    private final GameModeRevisionRepository revisions;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;
    private final TransactionOperations transactions;

    public GameModeSlugs(GameModeSlugRepository slugs, GameModeRepository modes, GameModeRevisionRepository revisions,
            CurrentActor actors, AuditLog audit, Clock clock, TransactionOperations transactions) {
        this.slugs = slugs;
        this.modes = modes;
        this.revisions = revisions;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
        this.transactions = transactions;
    }

    /**
     * Gives each of these modes that readers can open a slug in every Wiki locale where it has none yet and has a
     * candidate. A slug already stored is never changed, so running it again changes nothing. It runs in the caller's
     * transaction right after a publication.
     *
     * @return how many slugs were stored
     */
    @Transactional
    public int ensureMissing(Collection<UUID> modeIds) {
        if (modeIds.isEmpty()) {
            return 0;
        }

        return fill(slugs.modesWith(RevisionState.PUBLISHED, modeIds));
    }

    /** {@link #ensureMissing} for every mode; the service runs it once at startup. */
    @Transactional
    public int ensureMissingForAll() {
        return fill(slugs.modesWith(RevisionState.PUBLISHED));
    }

    /**
     * Whether a game mode holds {@code code} as a slug, current or retired, in any locale. A code reaches its mode
     * in every locale, so a new mode may not take a slug another one holds as its code.
     */
    public boolean isSlug(String code) {
        return slugs.existsBySlug(code);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public PublicSlugs.View view(UUID modeId) {
        modes.findById(modeId).orElseThrow(GameModeSlugs::notFound);
        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(modeId));
    }

    /**
     * Makes {@code slug} the mode's current slug in {@code locale}. The current slug is retired and keeps leading to
     * the mode; a retired slug of the same mode is revived instead of stored again.
     */
    @PreAuthorize("hasAuthority('gamemode:publish')")
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    public PublicSlugs.View change(UUID modeId, String locale, SetSlugCommand input) {
        String slug = input.slug();
        if (!CatalogLocales.WIKI_LOCALES.contains(locale)) {
            throw invalid("Game modes have slugs only in the Wiki locales.");
        }
        var violation = CatalogSlugs.check(slug);
        if (violation.isPresent()) {
            throw new ApiException(GameModeErrorCode.GAME_MODE_SLUG_INVALID, "The slug is not a valid public slug.",
                    Map.of("violation", violation.get().name()));
        }

        try {
            return Objects.requireNonNull(transactions.execute(status -> attempt(modeId, locale, slug)));
        } catch (DataIntegrityViolationException clash) {
            // A fill or another change committed a clashing row after the checks and aborted the write. The
            // second attempt sees that row: it names the mode holding the slug, or retires a slug the fill has
            // just given this mode like any other current slug.
            try {
                return Objects.requireNonNull(transactions.execute(status -> attempt(modeId, locale, slug)));
            } catch (DataIntegrityViolationException again) {
                throw taken(locale, slug, null);
            }
        }
    }

    /** One attempt at {@link #change}, in a transaction of its own. */
    private PublicSlugs.View attempt(UUID modeId, String locale, String slug) {
        modes.lockById(modeId).orElseThrow(GameModeSlugs::notFound);
        if (slugs.modesWith(RevisionState.PUBLISHED, List.of(modeId)).isEmpty()) {
            throw invalid("Only a published game mode has public slugs.");
        }
        var rows = slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(modeId);
        var change = PublicSlugs.change(rows.stream().map(GameModeSlug::row).toList(), locale, slug);
        if (change == Change.UNCHANGED) {
            return viewOf(rows);
        }
        var holder = claims(slugs.findAll()).holder(locale, slug, modeId);
        if (holder.isPresent()) {
            throw taken(locale, slug, modes.findById(holder.get()).map(GameMode::getCode).orElse(null));
        }

        var actor = actors.require();
        var current = rows.stream().filter(row -> row.getLocale().equals(locale) && row.isCurrent()).findFirst()
                .orElse(null);
        write(modeId, locale, slug, change, rows, current, actor);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("kind", PublicSlugs.MODE);
        metadata.put("locale", locale);
        metadata.put("slug", slug);
        metadata.put("change", change.name());
        if (current != null) {
            metadata.put("previous", current.getSlug());
        }
        audit.record(new AuditEntry(actor, "GAME_MODE_SLUG_CHANGED", CatalogAggregates.PUBLIC_SLUG, modeId, null,
                null, null, null, metadata));

        return viewOf(slugs.findByOwnerIdOrderByCreatedAtAscIdAsc(modeId));
    }

    @Override
    public List<PublicSlugs.Entry> publicSlugs() {
        var owners = slugs.modesWith(RevisionState.PUBLISHED);
        if (owners.isEmpty()) {
            return List.of();
        }

        var rows = slugs.findByOwnerIdIn(owners).stream().collect(Collectors.groupingBy(GameModeSlug::getOwnerId,
                Collectors.mapping(GameModeSlug::row, Collectors.toList())));

        return modes.findAllById(owners).stream()
                .map(mode -> PublicSlugs.entry(PublicSlugs.MODE, mode.getId(), mode.getCode(),
                        rows.getOrDefault(mode.getId(), List.of()), List.of()))
                .toList();
    }

    private int fill(Collection<UUID> published) {
        var owners = published.stream().distinct().toList();
        if (owners.isEmpty()) {
            return 0;
        }

        var stored = slugs.findAll();
        var claims = claims(stored);
        Map<UUID, Set<String>> covered = new HashMap<>();
        stored.stream().filter(GameModeSlug::isCurrent)
                .forEach(row -> covered.computeIfAbsent(row.getOwnerId(), ignored -> new HashSet<>())
                        .add(row.getLocale()));
        var entries = modes.findAllById(owners).stream()
                .sorted(Comparator.comparing(GameMode::getCreatedAt).thenComparing(GameMode::getCode)).toList();

        var contents = revisions.latestPublished().stream()
                .collect(Collectors.toMap(GameModeRevision::getModeId, GameModeRevision::getContent));

        Instant now = clock.instant();
        int created = 0;
        for (var mode : entries) {
            for (String locale : CatalogLocales.WIKI_LOCALES) {
                String base = covered.getOrDefault(mode.getId(), Set.of()).contains(locale)
                        ? null
                        : candidate(mode, contents.get(mode.getId()), locale);
                if (base != null) {
                    String slug = claims.claim(locale, base, mode.getId());
                    created += slugs.insertIfFree(UUID.randomUUID(), mode.getId(), locale, slug, now, FILL.issuer(),
                            FILL.subject());
                }
            }
        }

        if (created > 0) {
            audit.record(new AuditEntry(FILL, "GAME_MODE_SLUGS_FILLED", CatalogAggregates.PUBLIC_SLUG,
                    PublicSlugs.FILL_AUDIT_ID, null, null, null, null,
                    Map.of("kind", PublicSlugs.MODE, "created", created)));
        }

        return created;
    }

    /**
     * vi-VN: the code; the other Wiki locales: the mode's name there, folded, unless it only repeats a Vietnamese
     * name. A name such as 5v5 is the same in both languages, so it may give both the same slug.
     */
    private static @Nullable String candidate(GameMode mode, @Nullable GameModeContent content, String locale) {
        if (locale.equals(CatalogLocales.DEFAULT)) {
            return CatalogSlugs.check(mode.getCode()).isEmpty() ? mode.getCode() : null;
        }

        String name = content == null ? null : ModeTexts.words(content, content.name()).get(locale);
        return name == null || TranslationCoverage.isCopy(name, content.name())
                ? null
                : CatalogSlugs.fold(name).orElse(null);
    }

    /** Every mode slug and every mode code. */
    private CatalogSlugs.Claims<UUID> claims(List<GameModeSlug> stored) {
        var claims = new CatalogSlugs.Claims<UUID>();
        stored.forEach(row -> claims.slug(row.getLocale(), row.getSlug(), row.getOwnerId()));
        slugs.codes().forEach(code -> claims.identifier(code.getIdentifier(), code.getModeId()));
        return claims;
    }

    private void write(UUID modeId, String locale, String slug, Change change, List<GameModeSlug> rows,
            @Nullable GameModeSlug current, Actor actor) {
        Instant now = clock.instant();
        if (current != null) {
            current.retire(now);
        }
        // Written before the new current slug: a mode has at most one current slug per locale.
        slugs.flush();
        if (change == Change.REVIVE) {
            rows.stream().filter(row -> row.getLocale().equals(locale) && row.getSlug().equals(slug))
                    .forEach(GameModeSlug::revive);
        } else {
            slugs.save(GameModeSlug.current(modeId, locale, slug, actor.issuer(), actor.subject(), now));
        }
        slugs.flush();
    }

    private static PublicSlugs.View viewOf(List<GameModeSlug> rows) {
        return PublicSlugs.view(rows.stream().map(GameModeSlug::row).toList());
    }

    private static ApiException notFound() {
        return new ApiException(GameModeErrorCode.GAME_MODE_NOT_FOUND, "The game mode was not found.");
    }

    private static ApiException invalid(String message) {
        return new ApiException(GameModeErrorCode.GAME_MODE_INVALID_CONTENT, message);
    }

    private static ApiException taken(String locale, String slug, @Nullable String holderCode) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("locale", locale);
        context.put("slug", slug);
        if (holderCode != null) {
            context.put("takenBy", holderCode);
        }
        return new ApiException(GameModeErrorCode.GAME_MODE_SLUG_TAKEN, "Another game mode already uses this slug.",
                context);
    }
}
