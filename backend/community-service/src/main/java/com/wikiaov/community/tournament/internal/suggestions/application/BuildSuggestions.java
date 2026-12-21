package com.wikiaov.community.tournament.internal.suggestions.application;

import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.HeroProfile;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggester;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion;
import com.wikiaov.community.tournament.internal.suggestions.domain.HeroKit;
import com.wikiaov.community.tournament.internal.suggestions.domain.SuggestionPool;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;

/**
 * Suggests what a hero takes from the games recorded so far (ADR-043). Recording asks for it with the catalog its game is
 * read in, so only what that patch holds is suggested; one day a public page may ask the same from published games.
 */
@Service
public class BuildSuggestions {
    /** Players finish their items and fill their arcana pages with stones of this tier alone. */
    static final int FINISHED_TIER = 3;

    private final WikiCatalog catalog;
    private final RecordedLoadouts recorded;

    public BuildSuggestions(WikiCatalog catalog, RecordedLoadouts recorded) {
        this.catalog = catalog;
        this.recorded = recorded;
    }

    /**
     * What the hero is likely to take in {@code lane}, for recording a game in the catalog of {@code region},
     * {@code locale}, {@code seasonId} and {@code patchVariantId}: its spells and emblems, its finished items and its
     * stones of tier III. The picks of {@code gameId}, the game being recorded, are left out, so they never suggest
     * themselves. Calls the wiki first and reads the games after, so no transaction is held over the call.
     */
    public BuildSuggestion forRecording(UUID heroId, @Nullable Lane lane, @Nullable UUID gameId, String region,
            String locale, @Nullable UUID seasonId, @Nullable UUID patchVariantId, boolean includeUnscoped) {
        var references = catalog.read(region, locale, seasonId, patchVariantId, includeUnscoped);
        var kits = kits(catalog.heroProfiles(region));

        var seats = recorded.current(gameId);

        return BuildSuggester.suggest(heroId, lane, seats, kits, pool(references));
    }

    static SuggestionPool pool(Catalog catalog) {
        return new SuggestionPool(ids(catalog.spells(), false), ids(catalog.enchantments(), false),
                ids(catalog.arcana(), true), ids(catalog.items(), true));
    }

    private static Set<UUID> ids(List<Reference> references, boolean finishedOnly) {
        var ids = new HashSet<UUID>();
        for (var reference : references) {
            boolean finished = reference.tier() != null && reference.tier() == FINISHED_TIER;
            // An entry the game has removed is never suggested, even to a game without a patch (ADR-065).
            if (reference.id() != null && reference.removedInPatch() == null && (!finishedOnly || finished)) {
                ids.add(reference.id());
            }
        }
        return ids;
    }

    private static Map<UUID, HeroKit> kits(List<HeroProfile> profiles) {
        return profiles.stream().filter(Objects::nonNull)
                .map(profile -> new HeroKit(profile.id(), Set.copyOf(profile.roles()),
                        Set.copyOf(profile.positions()), Set.copyOf(profile.traits())))
                .collect(Collectors.toMap(HeroKit::heroId, Function.identity(), (one, other) -> one));
    }
}
