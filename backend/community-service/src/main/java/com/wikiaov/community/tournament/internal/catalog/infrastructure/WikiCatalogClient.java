package com.wikiaov.community.tournament.internal.catalog.infrastructure;

import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ItemCategory;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ReferenceStat;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ShopPlace;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriBuilder;

/** Reads the public catalog API of wiki-service over HTTP and maps its JSON to the port's records. */
@Component
public class WikiCatalogClient implements WikiCatalogSource {
    private static final int REFERENCE_PAGE_SIZE = 100;
    /** The heroes of the game fit in a few pages; a list longer than this is read no further. */
    private static final int MAX_HERO_PAGES = 10;
    /** The largest page the public skin list answers. */
    private static final int SKIN_PAGE_SIZE = 60;
    /** The skins of the game fit in a few dozen pages; a list longer than this is read no further. */
    private static final int MAX_SKIN_PAGES = 60;

    private final RestClient client;

    public WikiCatalogClient(@Value("${community.wiki-base-url}") String baseUrl) {
        var factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public List<Market> markets() {
        List<?> values = call(() -> client.get().uri("/api/wiki/v1/regions").retrieve().body(List.class));
        if (values == null) {
            return List.of();
        }
        return values.stream().map(WikiCatalogClient::map)
                .map(market -> new Market(string(market.get("code")), Boolean.TRUE.equals(market.get("available"))))
                .toList();
    }

    @Override
    public CatalogContext context(String region, String locale) {
        var data = read(builder -> builder.path("/api/wiki/v1/catalog-context").queryParam("region", region)
                .queryParam("locale", locale).build());
        var seasons = maps(data.get("seasons")).stream().map(season -> new Season(uuid(season.get("id")),
                string(season.get("name")),
                maps(season.get("patches")).stream().map(WikiCatalogClient::patch).toList()))
                .toList();
        return new CatalogContext(uuid(map(data.get("current")).get("rulesetId")), seasons);
    }

    @Override
    public ReferencePage references(String kind, ReferenceScope scope, int page) {
        var data = read(builder -> {
            builder.path("/api/wiki/v1/" + kind).queryParam("region", scope.region())
                    .queryParam("locale", scope.locale());
            // Players pick a hero's forms, never the hero that holds them, so games keep each form's id (ADR-024).
            if (kind.equals("heroes")) {
                builder.queryParam("playable", true);
            }
            builder.queryParam("page", page).queryParam("size", REFERENCE_PAGE_SIZE);
            if (scope.seasonId() != null) {
                builder.queryParam("seasonId", scope.seasonId());
            }
            if (scope.patchVariantId() != null) {
                builder.queryParam("patchVariantId", scope.patchVariantId());
            }
            if ((scope.seasonId() != null || scope.patchVariantId() != null) && scope.includeUnscoped()) {
                builder.queryParam("includeUnscoped", true);
            }
            return builder.build();
        });
        // The public hero list answers its rows under "page", next to the context it was read in; the other lists
        // are a bare page.
        var rows = kind.equals("heroes") ? map(data.get("page")) : data;
        var items = maps(rows.get("items")).stream().map(row -> reference(row, kind)).toList();
        return new ReferencePage(items, number(rows.get("totalElements")));
    }

    @Override
    public ReferencePage removed(String kind, String region, String locale, int page) {
        var data = read(builder -> builder.path("/api/wiki/v1/" + kind + "/removed").queryParam("region", region)
                .queryParam("locale", locale).queryParam("page", page).queryParam("size", REFERENCE_PAGE_SIZE)
                .build());
        var items = maps(data.get("items")).stream()
                .map(row -> reference(map(row.get("entry")), kind).asRemovedIn(string(row.get("removedInPatchCode"))))
                .toList();
        return new ReferencePage(items, number(data.get("totalElements")));
    }

    @Override
    public List<ItemCategory> itemCategories(String locale) {
        List<?> values = call(() -> client.get()
                .uri(builder -> builder.path("/api/wiki/v1/item-categories").queryParam("locale", locale).build())
                .retrieve().body(List.class));
        if (values == null) {
            return List.of();
        }
        return values.stream().map(WikiCatalogClient::map).filter(category -> string(category.get("code")) != null)
                .map(category -> {
                    var text = maps(category.get("translations"));
                    String name = text.isEmpty() ? null : string(text.getFirst().get("name"));
                    String code = string(category.get("code"));
                    return new ItemCategory(code, name == null ? code : name, url(map(category.get("icon"))));
                }).toList();
    }

    @Override
    public List<HeroProfile> heroProfiles(String region, String locale) {
        var traits = new HashMap<UUID, List<String>>();
        var view = read(builder -> builder.path("/api/wiki/v1/hero-traits").queryParam("region", region).build());
        for (var trait : maps(view.get("traits"))) {
            String code = string(trait.get("code"));
            for (var hero : maps(trait.get("heroes"))) {
                UUID id = uuid(hero.get("id"));
                if (code != null && id != null) {
                    traits.computeIfAbsent(id, ignored -> new ArrayList<>()).add(code);
                }
            }
        }

        var profiles = new ArrayList<HeroProfile>();
        for (var row : playableHeroes(region, locale)) {
            UUID id = uuid(row.get("id"));
            if (id != null) {
                profiles.add(new HeroProfile(id, strings(row.get("roles")), strings(row.get("positions")),
                        traits.getOrDefault(id, List.of())));
            }
        }
        return List.copyOf(profiles);
    }

    @Override
    public List<HeroPortrait> heroPortraits(String region, String locale) {
        var portraits = new ArrayList<HeroPortrait>();
        for (var row : playableHeroes(region, locale)) {
            UUID id = uuid(row.get("id"));
            String url = url(map(row.get("portrait")));
            if (id != null && url != null) {
                portraits.add(new HeroPortrait(id, url));
            }
        }
        return List.copyOf(portraits);
    }

    @Override
    public List<SkinHead> skinHeads(String region, String locale) {
        var heads = new ArrayList<SkinHead>();
        for (int page = 0; page < MAX_SKIN_PAGES; page++) {
            int at = page;
            var rows = map(read(builder -> builder.path("/api/wiki/v1/skins").queryParam("region", region)
                    .queryParam("locale", locale).queryParam("page", at).queryParam("size", SKIN_PAGE_SIZE).build())
                    .get("page"));
            var items = maps(rows.get("items"));
            for (var row : items) {
                String url = url(map(row.get("head")));
                if (url != null) {
                    heads.add(new SkinHead(uuid(row.get("heroId")), string(row.get("heroCode")), url));
                }
            }
            if (items.isEmpty() || (long) (page + 1) * SKIN_PAGE_SIZE >= number(rows.get("totalElements"))) {
                break;
            }
        }
        return List.copyOf(heads);
    }

    /** The rows of every page of a market's playable heroes as the public hero list answers them. */
    private List<Map<String, Object>> playableHeroes(String region, String locale) {
        var heroes = new ArrayList<Map<String, Object>>();
        for (int page = 0; page < MAX_HERO_PAGES; page++) {
            int at = page;
            var rows = map(read(builder -> builder.path("/api/wiki/v1/heroes").queryParam("region", region)
                    .queryParam("locale", locale).queryParam("playable", true).queryParam("page", at)
                    .queryParam("size", REFERENCE_PAGE_SIZE).build()).get("page"));
            var items = maps(rows.get("items"));
            heroes.addAll(items);
            if (items.isEmpty() || heroes.size() >= number(rows.get("totalElements"))) {
                break;
            }
        }
        return heroes;
    }

    private Map<String, Object> read(Function<UriBuilder, URI> uri) {
        Map<?, ?> body = call(() -> client.get().uri(uri).retrieve().body(Map.class));
        return map(body);
    }

    private static <T> T call(Supplier<T> request) {
        try {
            return request.get();
        } catch (RestClientException failure) {
            throw new Unavailable(failure);
        }
    }

    private static Patch patch(Map<String, Object> patch) {
        return new Patch(uuid(patch.get("id")), uuid(patch.get("patchId")), string(patch.get("code")),
                string(patch.get("title")),
                uuid(patch.get("rulesetId")), number(patch.get("ordinal")));
    }

    private static Reference reference(Map<String, Object> row, String kind) {
        var content = map(row.get("content"));
        var translations = maps(content.get("translations"));
        var text = translations.isEmpty() ? Map.<String, Object>of() : translations.getFirst();
        String name = string(row.get("name"));
        if (name == null) {
            name = string(text.get("name"));
        }

        String icon = null;
        if (kind.equals("heroes")) {
            icon = url(map(row.get("head")));
        } else {
            var media = map(row.get("media"));
            String asset = string(content.get("iconAssetId"));
            if (asset != null) {
                icon = url(map(media.get(asset)));
            }
        }

        UUID revision = uuid(row.get("revisionId"));
        if (revision == null) {
            revision = uuid(map(row.get("revision")).get("id"));
        }
        return new Reference(uuid(row.get("id")), string(row.get("code")),
                name == null ? string(row.get("code")) : name, icon, integer(content.get("tier")),
                string(content.get("color")), string(content.get("branchCode")), revision,
                maps(content.get("components")).stream().map(component -> uuid(component.get("itemId")))
                        .filter(Objects::nonNull).distinct().toList(),
                maps(content.get("effects")).stream().anyMatch(effect -> "ACTIVE".equals(effect.get("activation"))),
                kind.equals("enchantments") ? string(content.get("activation")) : null,
                kind.equals("items") ? shop(content) : null,
                kind.equals("arcana")
                        ? maps(content.get("stats")).stream().map(stat -> string(stat.get("key")))
                                .filter(Objects::nonNull).toList()
                        : null,
                kind.equals("heroes") ? uuid(map(row.get("parent")).get("id")) : null,
                kind.equals("arcana") ? stats(content) : null);
    }

    /** What one arcana gives of each stat; a stat without a code or a figure is left out. */
    private static List<ReferenceStat> stats(Map<String, Object> content) {
        return maps(content.get("stats")).stream()
                .filter(stat -> string(stat.get("key")) != null && stat.get("value") instanceof Number)
                .map(stat -> new ReferenceStat(string(stat.get("key")), ((Number) stat.get("value")).doubleValue(),
                        string(stat.get("unit"))))
                .toList();
    }

    /** The shop cell of an item: the first one in the item's own group, else its first, else its group alone. */
    private static @Nullable ShopPlace shop(Map<String, Object> content) {
        String category = string(content.get("categoryCode"));
        var places = maps(content.get("shopPositions")).stream()
                .filter(place -> string(place.get("categoryCode")) != null).toList();
        var place = places.stream().filter(entry -> category == null || category.equals(entry.get("categoryCode")))
                .findFirst().orElse(places.isEmpty() ? null : places.getFirst());
        if (place == null) {
            return category == null ? null : new ShopPlace(category, null, null, null);
        }
        return new ShopPlace(string(place.get("categoryCode")), integer(place.get("row")),
                integer(place.get("column")), string(place.get("variant")));
    }

    private static @Nullable String url(Map<String, Object> asset) {
        return string(map(asset.get("currentVersion")).get("url"));
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(@Nullable Object value) {
        return value instanceof Map<?, ?> ? (Map<String, Object>) value : Map.of();
    }

    private static List<Map<String, Object>> maps(@Nullable Object value) {
        return value instanceof List<?> list
                ? list.stream().filter(Map.class::isInstance).map(WikiCatalogClient::map).toList()
                : List.of();
    }

    private static List<String> strings(@Nullable Object value) {
        return value instanceof List<?> list
                ? list.stream().filter(String.class::isInstance).map(String.class::cast).toList()
                : List.of();
    }

    private static @Nullable UUID uuid(@Nullable Object value) {
        return value instanceof String text && !text.isBlank() ? UUID.fromString(text) : null;
    }

    private static @Nullable String string(@Nullable Object value) {
        return value instanceof String text ? text : null;
    }

    private static long number(@Nullable Object value) {
        return value instanceof Number number ? number.longValue() : 0;
    }

    private static @Nullable Integer integer(@Nullable Object value) {
        return value instanceof Number number ? number.intValue() : null;
    }
}
