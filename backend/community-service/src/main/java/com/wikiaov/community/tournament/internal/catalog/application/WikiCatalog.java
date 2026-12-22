package com.wikiaov.community.tournament.internal.catalog.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.HeroPortrait;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.HeroProfile;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.Patch;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.ReferenceScope;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.Season;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.SkinHead;
import com.wikiaov.community.tournament.internal.domain.CatalogLocales;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BorrowedList;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ResolvedContext;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * The wiki references a game records, for one market, locale and patch. Each item, arcana, emblem and spell applies on
 * the wiki from the patch it came into the game, so the game takes the lists of its own patch. A list the patch holds
 * nothing of is read from the nearest later patch that holds it: in the same season for heroes, in any season of the
 * ruleset for the others. A list taken from a later patch is named in the context. The groups of the game's shop come
 * with the items. Answers are cached for a minute; the source is reached through {@link WikiCatalogSource}.
 */
@Service
public class WikiCatalog {
    /** A catalog with more pages than this per reference list is refused rather than read without end. */
    private static final int MAX_REFERENCE_PAGES = 100;
    private static final int MAX_CACHED_CATALOGS = 128;
    private static final int MAX_CACHED_LISTS = 1024;
    private static final long CACHE_SECONDS = 60;
    private static final long PROFILE_SECONDS = 600;
    private static final long SKIN_SECONDS = 3600;

    private record Key(
            String region,
            String locale,
            UUID season,
            UUID patch,
            boolean unscoped
    ) {
        ReferenceScope scope() {
            return new ReferenceScope(region, locale, season, patch, unscoped);
        }
    }

    /**
     * The context of a catalog, the patches of its season after its own, and the patches of the same ruleset after its
     * own in every season, each nearest first.
     */
    private record Resolution(
            ResolvedContext context,
            List<LaterPatch> laterInSeason,
            List<LaterPatch> later
    ) {
    }

    private record LaterPatch(
            UUID seasonId,
            Patch patch
    ) {
    }

    private record ListKey(
            String kind,
            Key key
    ) {
    }

    private record CachedList(
            List<Reference> references,
            Instant expiresAt
    ) {
    }

    private record Cached(
            Catalog catalog,
            Instant expiresAt
    ) {
    }

    private record CachedProfiles(
            List<HeroProfile> profiles,
            Instant expiresAt
    ) {
    }

    private record CachedSkins(
            List<SkinHead> heads,
            Instant expiresAt
    ) {
    }

    private record CachedPortraits(
            List<HeroPortrait> portraits,
            Instant expiresAt
    ) {
    }

    private final WikiCatalogSource source;
    private final Map<Key, Cached> cache = new ConcurrentHashMap<>();
    private final Map<ListKey, CachedList> lists = new ConcurrentHashMap<>();
    private final Map<String, CachedProfiles> profiles = new ConcurrentHashMap<>();
    private final Map<String, CachedSkins> skins = new ConcurrentHashMap<>();
    private final Map<String, CachedPortraits> portraits = new ConcurrentHashMap<>();

    public WikiCatalog(WikiCatalogSource source) {
        this.source = source;
    }

    public Catalog read(String region, String locale, UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        if (region == null || !region.matches("[A-Z]{2,16}") || !CatalogLocales.supported(locale)) {
            throw TournamentErrors.invalid("Choose a valid region and supported locale.");
        }
        var key = new Key(region, locale, seasonId, patchVariantId, includeUnscoped);
        var cached = cache.get(key);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.catalog();
        }

        try {
            if (!marketAvailable(region)) {
                if (seasonId != null || patchVariantId != null) {
                    throw TournamentErrors.invalid(
                            "Historical wiki data is unavailable for this market. Record observed names without a linked patch.");
                }
                var unknown = new ResolvedContext(region, locale, null, null, null, null, null, null, true,
                        includeUnscoped);
                return remember(key, new Catalog(List.of(), List.of(), List.of(), List.of(), List.of(), unknown));
            }

            var resolution = context(key);
            var context = resolution.context();
            var resolved = new Key(region, locale, context.seasonId(), context.patchVariantId(), includeUnscoped);
            var borrowed = new ArrayList<BorrowedList>();
            var heroes = references("heroes", resolved, resolution.laterInSeason(), borrowed);
            var items = withRemoved("items", resolved, references("items", resolved, resolution.later(), borrowed));
            var arcana = withRemoved("arcana", resolved,
                    references("arcana", resolved, resolution.later(), borrowed));
            var enchantments = withRemoved("enchantments", resolved,
                    references("enchantments", resolved, resolution.later(), borrowed));
            var spells = withRemoved("spells", resolved, references("spells", resolved, resolution.later(), borrowed));
            return remember(key, new Catalog(heroes, items, arcana, enchantments, spells,
                    context.withBorrowed(borrowed), items.isEmpty() ? List.of() : source.itemCategories(locale)));
        } catch (WikiCatalogSource.Unavailable unavailable) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_WIKI_UNAVAILABLE,
                    "The published wiki catalog is unavailable. Retry before publishing.", unavailable);
        }
    }

    /**
     * The playable heroes of a market with their classes, lanes and kit traits, as the wiki publishes them today. They
     * change with an edit of the wiki, not with a game, so they are kept for ten minutes. A wiki that cannot be reached
     * answers none, and is asked again after a minute.
     */
    public List<HeroProfile> heroProfiles(String region) {
        if (region == null || !region.matches("[A-Z]{2,16}")) {
            throw TournamentErrors.invalid("Choose a valid region.");
        }
        var cached = profiles.get(region);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.profiles();
        }

        try {
            var read = source.heroProfiles(region, CatalogLocales.DEFAULT);
            profiles.put(region, new CachedProfiles(read, Instant.now().plusSeconds(PROFILE_SECONDS)));
            return read;
        } catch (WikiCatalogSource.Unavailable unavailable) {
            profiles.put(region, new CachedProfiles(List.of(), Instant.now().plusSeconds(CACHE_SECONDS)));
            return List.of();
        }
    }

    /**
     * The head pictures of every skin of a market's heroes, as the wiki publishes them today. Skins come with events,
     * not with patches, so they are kept for an hour. A wiki that cannot be reached answers none, and is asked again
     * after a minute.
     */
    public List<SkinHead> skinHeads(String region) {
        if (region == null || !region.matches("[A-Z]{2,16}")) {
            throw TournamentErrors.invalid("Choose a valid region.");
        }
        var cached = skins.get(region);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.heads();
        }

        try {
            var read = source.skinHeads(region, CatalogLocales.DEFAULT);
            skins.put(region, new CachedSkins(read, Instant.now().plusSeconds(SKIN_SECONDS)));
            return read;
        } catch (WikiCatalogSource.Unavailable unavailable) {
            skins.put(region, new CachedSkins(List.of(), Instant.now().plusSeconds(CACHE_SECONDS)));
            return List.of();
        }
    }

    /**
     * The portraits of a market's playable heroes, as the wiki publishes them today: the pictures broadcasts cut banned
     * heroes from. They change with a hero's new art, not with a patch, so they are kept for an hour. A wiki that cannot
     * be reached answers none, and is asked again after a minute.
     */
    public List<HeroPortrait> heroPortraits(String region) {
        if (region == null || !region.matches("[A-Z]{2,16}")) {
            throw TournamentErrors.invalid("Choose a valid region.");
        }
        var cached = portraits.get(region);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.portraits();
        }

        try {
            var read = source.heroPortraits(region, CatalogLocales.DEFAULT);
            portraits.put(region, new CachedPortraits(read, Instant.now().plusSeconds(SKIN_SECONDS)));
            return read;
        } catch (WikiCatalogSource.Unavailable unavailable) {
            portraits.put(region, new CachedPortraits(List.of(), Instant.now().plusSeconds(CACHE_SECONDS)));
            return List.of();
        }
    }

    private Catalog remember(Key key, Catalog catalog) {
        if (cache.size() > MAX_CACHED_CATALOGS) {
            cache.clear();
        }
        cache.put(key, new Cached(catalog, Instant.now().plusSeconds(CACHE_SECONDS)));
        return catalog;
    }

    private boolean marketAvailable(String region) {
        return source.markets().stream().filter(market -> region.equals(market.code())).findFirst()
                .map(WikiCatalogSource.Market::available)
                .orElseThrow(() -> TournamentErrors.invalid("Choose a known game market."));
    }

    /**
     * The season and patch the game names; with a season only, its latest patch. The patch may be named by the
     * market's release or by the Wiki patch, as a stage's patch line names it; either resolves to the release.
     */
    private Resolution context(Key key) {
        var data = source.context(key.region(), key.locale());
        Season selectedSeason = null;
        Patch selectedPatch = null;
        for (var season : data.seasons()) {
            for (var patch : season.patches()) {
                boolean selected = key.patch() != null
                        ? key.patch().equals(patch.id()) || key.patch().equals(patch.patchId())
                        : key.season() != null && key.season().equals(season.id());
                if (selected && (selectedPatch == null || patch.ordinal() > selectedPatch.ordinal())) {
                    selectedSeason = season;
                    selectedPatch = patch;
                }
            }
        }

        if ((key.season() != null || key.patch() != null) && selectedPatch == null) {
            throw TournamentErrors.invalid("The selected season or patch is unavailable in this market.");
        }
        if (key.season() != null && !key.season().equals(selectedSeason.id())) {
            throw TournamentErrors.invalid("The selected patch does not belong to this season.");
        }

        if (selectedPatch == null) {
            return new Resolution(new ResolvedContext(key.region(), key.locale(), data.currentRulesetId(), null, null,
                    null, null, null, true, key.unscoped()), List.of(), List.of());
        }

        long ordinal = selectedPatch.ordinal();
        var seasonId = selectedSeason.id();
        var laterInSeason = selectedSeason.patches().stream()
                .filter(patch -> patch.id() != null && patch.ordinal() > ordinal)
                .sorted(Comparator.comparingLong(Patch::ordinal))
                .map(patch -> new LaterPatch(seasonId, patch))
                .toList();
        // Ordinals count the patches of one ruleset, so only those of the game's ruleset are later than its own.
        var ruleset = selectedPatch.rulesetId();
        var later = data.seasons().stream()
                .flatMap(season -> season.patches().stream()
                        .filter(patch -> patch.id() != null && patch.ordinal() > ordinal
                                && Objects.equals(patch.rulesetId(), ruleset))
                        .map(patch -> new LaterPatch(season.id(), patch)))
                .sorted(Comparator.comparingLong(next -> next.patch().ordinal()))
                .toList();

        return new Resolution(new ResolvedContext(key.region(), key.locale(),
                ruleset != null ? ruleset : data.currentRulesetId(), seasonId,
                selectedSeason.name(), selectedPatch.id(), selectedPatch.code(), selectedPatch.title(), false,
                key.unscoped()), laterInSeason, later);
    }

    /**
     * A reference list of the patch; when the patch holds nothing of it, the list of the nearest later patch that does,
     * which is then named in {@code borrowed}.
     */
    private List<Reference> references(String kind, Key key, List<LaterPatch> later, List<BorrowedList> borrowed) {
        var own = references(kind, key);
        if (!own.isEmpty()) {
            return own;
        }

        for (var next : later) {
            var other = references(kind, at(key, next));
            if (!other.isEmpty()) {
                borrowed.add(borrowed(kind, next.patch()));
                return other;
            }
        }
        return own;
    }

    /**
     * A game without a patch is often an old one, so it may pick what the game has since removed (ADR-065): the list
     * of today, then the removed entries it does not hold, each marked with the patch that removed it. A game with a
     * patch keeps the list of that patch, which already holds what the game had then.
     */
    private List<Reference> withRemoved(String kind, Key key, List<Reference> current) {
        if (key.patch() != null) {
            return current;
        }

        var listKey = new ListKey(kind + "/removed", key);
        var cached = lists.get(listKey);
        List<Reference> removed;
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            removed = cached.references();
        } else {
            removed = readRemoved(kind, key);
            lists.put(listKey, new CachedList(removed, Instant.now().plusSeconds(CACHE_SECONDS)));
        }
        if (removed.isEmpty()) {
            return current;
        }

        var held = current.stream().map(Reference::id).collect(Collectors.toSet());
        var merged = new ArrayList<>(current);
        removed.stream().filter(entry -> !held.contains(entry.id())).forEach(merged::add);
        return List.copyOf(merged);
    }

    private List<Reference> readRemoved(String kind, Key key) {
        var result = new ArrayList<Reference>();
        for (int page = 0; page < MAX_REFERENCE_PAGES; page++) {
            var data = source.removed(kind, key.region(), key.locale(), page);
            result.addAll(data.items());
            if (data.items().isEmpty() || result.size() >= data.totalElements()) {
                return List.copyOf(result);
            }
        }
        throw new ApiException(TournamentErrorCode.TOURNAMENT_CATALOG_LIMIT,
                "The wiki catalog exceeds the supported reference limit.");
    }

    private static Key at(Key key, LaterPatch next) {
        return new Key(key.region(), key.locale(), next.seasonId(), next.patch().id(), key.unscoped());
    }

    private static BorrowedList borrowed(String kind, Patch patch) {
        return new BorrowedList(kind, patch.id(), patch.code(), patch.title());
    }

    /** One reference list as the source pages it, kept for a minute since many catalogs read the same later lists. */
    private List<Reference> references(String kind, Key key) {
        var listKey = new ListKey(kind, key);
        var cached = lists.get(listKey);
        if (cached != null && cached.expiresAt().isAfter(Instant.now())) {
            return cached.references();
        }

        var references = read(kind, key);
        if (lists.size() > MAX_CACHED_LISTS) {
            lists.clear();
        }
        lists.put(listKey, new CachedList(references, Instant.now().plusSeconds(CACHE_SECONDS)));
        return references;
    }

    private List<Reference> read(String kind, Key key) {
        var result = new ArrayList<Reference>();
        for (int page = 0; page < MAX_REFERENCE_PAGES; page++) {
            var data = source.references(kind, key.scope(), page);
            result.addAll(data.items());
            if (data.items().isEmpty() || result.size() >= data.totalElements()) {
                return List.copyOf(result);
            }
        }
        throw new ApiException(TournamentErrorCode.TOURNAMENT_CATALOG_LIMIT,
                "The wiki catalog exceeds the supported reference limit.");
    }
}
