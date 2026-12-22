package com.wikiaov.community.tournament.internal.catalog.application.port;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.ItemCategory;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The published catalog of wiki-service: markets, seasons with their patches and the reference lists games pick
 * from. Calls leave the service, so they must never run inside a database transaction. A failed call throws
 * {@link Unavailable}.
 */
public interface WikiCatalogSource {
    List<Market> markets();

    CatalogContext context(String region, String locale);

    /** One page of a reference list: {@code heroes}, {@code items}, {@code arcana}, {@code enchantments}, ... */
    ReferencePage references(String kind, ReferenceScope scope, int page);

    /**
     * One page of the entries of a list ({@code items}, {@code arcana}, {@code enchantments}, {@code spells}) that a
     * recorded change took out of the game by the market's current patch, each as it was when removed and marked with
     * the patch that removed it (ADR-065); none where the wiki holds none.
     */
    default ReferencePage removed(String kind, String region, String locale, int page) {
        return new ReferencePage(List.of(), 0);
    }

    /** The groups of the game's shop in the wiki's order, named in the locale; none where the wiki holds none. */
    default List<ItemCategory> itemCategories(String locale) {
        return List.of();
    }

    /**
     * Every playable hero of a market as the wiki publishes it today, with its classes, lanes and kit traits; none where
     * the wiki holds none.
     */
    default List<HeroProfile> heroProfiles(String region, String locale) {
        return List.of();
    }

    /**
     * The head picture of every skin of a market's heroes as the wiki publishes them today; none where the wiki holds
     * none.
     */
    default List<SkinHead> skinHeads(String region, String locale) {
        return List.of();
    }

    /**
     * The portrait of every playable hero of a market as the wiki publishes it today, the picture a broadcast cuts a
     * banned hero from; none where the wiki holds none.
     */
    default List<HeroPortrait> heroPortraits(String region, String locale) {
        return List.of();
    }

    record Market(
            String code,
            boolean available
    ) {
    }

    /** A skin's head picture and the hero it belongs to, by id and by code. */
    record SkinHead(
            @Nullable UUID heroId,
            @Nullable String heroCode,
            String url
    ) {
    }

    /** A hero's portrait picture. */
    record HeroPortrait(
            UUID heroId,
            String url
    ) {
    }

    record CatalogContext(
            @Nullable UUID currentRulesetId,
            List<Season> seasons
    ) {
        public CatalogContext {
            seasons = List.copyOf(seasons);
        }
    }

    record Season(
            @Nullable UUID id,
            @Nullable String name,
            List<Patch> patches
    ) {
        public Season {
            patches = List.copyOf(patches);
        }
    }

    /** One market's release of a patch: {@code id} is the release (patch variant), {@code patchId} the patch. */
    record Patch(
            @Nullable UUID id,
            @Nullable UUID patchId,
            @Nullable String code,
            @Nullable String title,
            @Nullable UUID rulesetId,
            long ordinal
    ) {
    }

    /** Which entries a reference list holds; season and patch narrow it to what existed then. */
    record ReferenceScope(
            String region,
            String locale,
            @Nullable UUID seasonId,
            @Nullable UUID patchVariantId,
            boolean includeUnscoped
    ) {
    }

    /** A playable hero: its classes ({@code MAGE}...), lanes ({@code MID}...) and kit traits ({@code DASH}...). */
    record HeroProfile(
            UUID id,
            List<String> roles,
            List<String> positions,
            List<String> traits
    ) {
        public HeroProfile {
            roles = List.copyOf(roles);
            positions = List.copyOf(positions);
            traits = List.copyOf(traits);
        }
    }

    record ReferencePage(
            List<Reference> items,
            long totalElements
    ) {
        public ReferencePage {
            items = List.copyOf(items);
        }
    }

    /** wiki-service could not be reached or answered with an error. */
    class Unavailable extends RuntimeException {
        public Unavailable(Throwable cause) {
            super("The wiki catalog is unavailable.", cause);
        }
    }
}
