package com.wikiaov.community.tournament.internal.catalog.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.sun.net.httpserver.HttpServer;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource;
import com.wikiaov.community.tournament.internal.catalog.infrastructure.WikiCatalogClient;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ItemCategory;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ReferenceStat;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ShopPlace;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class WikiCatalogTest {
    private static final UUID SEASON = UUID.randomUUID(), OTHER = UUID.randomUUID(), FIRST = UUID.randomUUID(),
            LATEST = UUID.randomUUID(), RULESET = UUID.randomUUID(), HERO = UUID.randomUUID(),
            REVISION = UUID.randomUUID(), LATEST_PATCH = UUID.randomUUID(), ITEM = UUID.randomUUID(),
            PART = UUID.randomUUID(), OTHER_PART = UUID.randomUUID(), EMBLEM = UUID.randomUUID(),
            ARCANA = UUID.randomUUID(), HOLDER = UUID.randomUUID(), NEXT_SEASON = UUID.randomUUID(),
            NEXT = UUID.randomUUID(), NEW_ITEM = UUID.randomUUID(), NEW_HERO = UUID.randomUUID(),
            STRAY = UUID.randomUUID(), STRAY_ITEM = UUID.randomUUID(), RETIRED_EMBLEM = UUID.randomUUID();
    /** Whether the wiki knows a season after the game's, with a patch of the same ruleset and one of another. */
    private static volatile boolean laterSeason;
    private HttpServer server;
    private WikiCatalog catalog;
    private final List<String> requested = new ArrayList<>();

    @BeforeEach
    void start() throws Exception {
        laterSeason = false;
        server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/api/wiki/v1/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            requested.add(exchange.getRequestURI().toString());
            String response = body(path, exchange.getRequestURI().getQuery());
            byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        catalog = new WikiCatalog(new WikiCatalogClient("http://localhost:" + server.getAddress().getPort()));
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void seasonOnlyResolvesLatestPatchAndCapturesReferenceRevision() {
        var result = catalog.read("VN", "vi-VN", SEASON, null, false);
        assertThat(result.resolvedContext().patchVariantId()).isEqualTo(LATEST);
        assertThat(result.resolvedContext().unknown()).isFalse();
        assertThat(result.heroes().getFirst().revisionId()).isEqualTo(REVISION);
        // The hero is a form: the hero holding it lets a game keep a team to one of its forms.
        assertThat(result.heroes().getFirst().formOf()).isEqualTo(HOLDER);
        assertThat(requested).filteredOn(value -> isList(value))
                .allMatch(value -> value.contains("seasonId=" + SEASON) && value.contains("patchVariantId=" + LATEST));
        // Games record the form a player picked, so the hero list must name forms rather than holding heroes.
        assertThat(requested).filteredOn(value -> value.contains("/heroes?")).isNotEmpty()
                .allMatch(value -> value.contains("playable=true"));
        assertThat(requested).filteredOn(value -> value.contains("/items?"))
                .noneMatch(value -> value.contains("playable"));
        int size = requested.size();
        catalog.read("VN", "vi-VN", SEASON, null, false);
        assertThat(requested).hasSize(size);
        catalog.read("VN", "en-US", SEASON, null, false);
        assertThat(requested.size()).isGreaterThan(size);
    }

    @Test
    void aHeroProfileJoinsTheClassesAndLanesOfAHeroWithTheTraitsOfItsKitAndIsKept() {
        var profiles = catalog.heroProfiles("VN");

        assertThat(profiles).singleElement().satisfies(profile -> {
            assertThat(profile.id()).isEqualTo(HERO);
            assertThat(profile.roles()).containsExactly("MARKSMAN");
            assertThat(profile.positions()).containsExactly("DRAGON");
            assertThat(profile.traits()).containsExactly("DASH");
        });
        // Profiles are those of today, whatever patch a game was played in.
        assertThat(requested).filteredOn(value -> value.contains("/heroes?")).isNotEmpty()
                .allMatch(value -> value.contains("playable=true") && !value.contains("patchVariantId"));
        int size = requested.size();
        catalog.heroProfiles("VN");
        assertThat(requested).hasSize(size);
    }

    @Test
    void theSkinHeadsOfEveryPageAreReadOnceAndKept() {
        var heads = catalog.skinHeads("VN");

        assertThat(heads).extracting(WikiCatalogSource.SkinHead::url)
                .containsExactly("https://img.example/skin-0.png", "https://img.example/skin-60.png");
        assertThat(heads.getFirst().heroId()).isEqualTo(HERO);
        assertThat(heads.getFirst().heroCode()).isEqualTo("hero");
        assertThat(requested).filteredOn(value -> value.contains("/skins?")).hasSize(2)
                .allMatch(value -> value.contains("size=60"));
        int size = requested.size();
        catalog.skinHeads("VN");
        assertThat(requested).hasSize(size);
    }

    @Test
    void thePortraitsOfThePlayableHeroesAreReadAndKept() {
        var portraits = catalog.heroPortraits("VN");

        assertThat(portraits).containsExactly(
                new WikiCatalogSource.HeroPortrait(HERO, "https://img.example/hero-portrait.png"));
        assertThat(requested).filteredOn(value -> value.contains("/heroes?")).isNotEmpty()
                .allMatch(value -> value.contains("playable=true") && !value.contains("patchVariantId"));
        int size = requested.size();
        catalog.heroPortraits("VN");
        assertThat(requested).hasSize(size);
    }

    @Test
    void undatedObservationDoesNotInventPatchAndKnownScopeCanOptIntoUndatedEntries() {
        var result = catalog.read("VN", "vi-VN", null, null, false);
        assertThat(result.resolvedContext().unknown()).isTrue();
        assertThat(result.resolvedContext().patchVariantId()).isNull();
        assertThat(requested).allMatch(value -> !value.contains("patchVariantId"));
        requested.clear();
        catalog.read("VN", "vi-VN", SEASON, FIRST, true);
        var lists = requested.stream()
                .filter(value -> isList(value)).toList();
        assertThat(lists).allMatch(value -> value.contains("includeUnscoped=true"));
        // Each list is read at the game's own patch first; only a list it holds nothing of goes on to a later one.
        assertThat(lists).filteredOn(value -> value.contains("patchVariantId=" + FIRST)).hasSize(5);
    }

    @Test
    void aGameWithoutAPatchMayPickWhatTheGameHasSinceRemovedMarkedWithThePatchThatRemovedIt() {
        var result = catalog.read("VN", "vi-VN", null, null, false);

        assertThat(result.enchantments()).singleElement().satisfies(emblem -> {
            assertThat(emblem.id()).isEqualTo(RETIRED_EMBLEM);
            assertThat(emblem.branchCode()).isEqualTo("thanh-khoi-nguyen");
            assertThat(emblem.removedInPatch()).isEqualTo("2021-07-06");
        });
        // An entry the list of today still holds is not added again.
        assertThat(result.items()).extracting(reference -> reference.id()).containsExactly(ITEM);
        assertThat(result.items().getFirst().removedInPatch()).isNull();
        assertThat(requested).filteredOn(value -> value.contains("/removed?")).hasSize(4)
                .allMatch(value -> value.contains("region=VN") && !value.contains("patchVariantId"));
    }

    @Test
    void aGameWithAPatchKeepsTheListOfThatPatchAlone() {
        var result = catalog.read("VN", "vi-VN", SEASON, LATEST, false);

        assertThat(result.enchantments()).extracting(reference -> reference.id()).containsExactly(EMBLEM);
        assertThat(requested).noneMatch(value -> value.contains("/removed"));
    }

    @Test
    void aWikiPatchIdResolvesToTheMarketsReleaseOfThatPatch() {
        var result = catalog.read("VN", "vi-VN", SEASON, LATEST_PATCH, false);

        assertThat(result.resolvedContext().patchVariantId()).isEqualTo(LATEST);
        assertThat(requested).filteredOn(value -> isList(value))
                .allMatch(value -> value.contains("patchVariantId=" + LATEST));
    }

    @Test
    void aListThePatchHoldsNothingOfIsReadFromTheNextPatchOfTheSeasonThatHoldsIt() {
        var result = catalog.read("VN", "vi-VN", SEASON, FIRST, true);

        assertThat(result.resolvedContext().patchVariantId()).isEqualTo(FIRST);
        assertThat(result.enchantments()).extracting(reference -> reference.id()).containsExactly(EMBLEM);
        assertThat(result.enchantments().getFirst().branchCode()).isEqualTo("thanh-khoi-nguyen");
        // How an emblem works in a game comes along, since a button on screen gives it away.
        assertThat(result.enchantments().getFirst().activation()).isEqualTo("ACTIVE");
        assertThat(result.resolvedContext().borrowed()).singleElement().satisfies(list -> {
            assertThat(list.kind()).isEqualTo("enchantments");
            assertThat(list.patchVariantId()).isEqualTo(LATEST);
            assertThat(list.patchCode()).isEqualTo("patch-3");
        });
        // A list that no patch of the season holds stays empty, and is not named.
        assertThat(result.arcana()).isEmpty();
        assertThat(result.items()).extracting(reference -> reference.id()).containsExactly(ITEM, PART);
        assertThat(requested).filteredOn(value -> value.contains("/items?"))
                .allMatch(value -> value.contains("patchVariantId=" + FIRST));
    }

    @Test
    void aPatchKeepsItsOwnItemsAndBorrowsOnlyAListItHoldsNothingOfFromALaterSeason() {
        laterSeason = true;

        var result = catalog.read("VN", "vi-VN", SEASON, FIRST, true);

        // Each item applies on the wiki from the patch it came into the game, so a later patch adds none.
        assertThat(result.items()).extracting(reference -> reference.id()).containsExactly(ITEM, PART);
        assertThat(requested).filteredOn(value -> value.contains("/items?"))
                .allMatch(value -> value.contains("patchVariantId=" + FIRST));
        // Arcana that no patch of the season holds come from the nearest later patch of the ruleset.
        assertThat(result.arcana()).extracting(reference -> reference.id()).containsExactly(ARCANA);
        assertThat(result.resolvedContext().borrowed())
                .extracting(list -> list.kind(), list -> list.patchVariantId())
                .containsExactly(tuple("arcana", NEXT), tuple("enchantments", LATEST));
        assertThat(requested).filteredOn(value -> value.contains("patchVariantId=" + NEXT))
                .allMatch(value -> value.contains("seasonId=" + NEXT_SEASON));
        // Heroes are taken from no later season.
        assertThat(result.heroes()).extracting(reference -> reference.id()).containsExactly(HERO);
    }

    @Test
    void theLatestPatchOfASeasonHasNoLaterPatchToBorrowFrom() {
        var result = catalog.read("VN", "vi-VN", SEASON, LATEST, false);

        assertThat(result.resolvedContext().borrowed()).isEmpty();
        assertThat(result.enchantments()).hasSize(1);
    }

    @Test
    void anItemNamesTheItemsOfItsRecipe() {
        var items = catalog.read("VN", "vi-VN", null, null, false).items();

        assertThat(items.getFirst().components()).containsExactly(PART, OTHER_PART);
    }

    @Test
    void mismatchedSeasonPatchIsRejectedBeforeReadingGameplay() {
        assertThatThrownBy(() -> catalog.read("VN", "vi-VN", OTHER, FIRST, false))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("does not belong");
        assertThat(requested).hasSize(2);
    }

    @Test
    void unsupportedMarketKeepsManualObservationsWithoutFallingBackToVietnam() {
        var result = catalog.read("TH", "vi-VN", null, null, false);
        assertThat(result.heroes()).isEmpty();
        assertThat(result.resolvedContext().region()).isEqualTo("TH");
        assertThat(result.resolvedContext().unknown()).isTrue();
        assertThat(requested).hasSize(1);
        assertThatThrownBy(() -> catalog.read("TH", "vi-VN", SEASON, FIRST, false))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("unavailable for this market");
    }

    @Test
    void aWikiThatCannotBeReachedIsAnsweredAsUnavailable() {
        server.stop(0);

        assertThatThrownBy(() -> catalog.read("VN", "vi-VN", null, null, false))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_WIKI_UNAVAILABLE));
    }

    @Test
    void anItemSaysWhereTheShopListsItAndTheShopsGroupsComeInTheWikisOrder() {
        var result = catalog.read("VN", "vi-VN", null, null, false);

        assertThat(result.items().getFirst().shop()).isEqualTo(new ShopPlace("thu", 3, 2, null));
        assertThat(result.itemCategories()).containsExactly(new ItemCategory("cong", "Công", null),
                new ItemCategory("thu", "Thủ", "https://img.example/thu.png"));
        assertThat(requested).filteredOn(value -> value.contains("/item-categories?"))
                .singleElement().satisfies(value -> assertThat(value).contains("locale=vi-VN"));
        // Only items have a place in the shop.
        assertThat(result.heroes().getFirst().shop()).isNull();
    }

    @Test
    void aSupportItemKeepsTheSetOfItsGroupAndAnItemWithoutACellKeepsItsGroup() {
        assertThat(catalog.read("VN", "vi-VN", SEASON, FIRST, true).items())
                .extracting(reference -> reference.shop())
                .containsExactly(new ShopPlace("phu-tro", 0, 2, "fire"), new ShopPlace("cong", null, null, null));
    }

    @Test
    void anArcanaNamesTheStatsItGivesAndNothingElseDoes() {
        var result = catalog.read("VN", "vi-VN", null, null, false);

        assertThat(result.arcana()).singleElement()
                .satisfies(arcana -> assertThat(arcana.statKeys()).containsExactly("physical-lifesteal", "max-health"));
        assertThat(result.items().getFirst().statKeys()).isEmpty();
    }

    @Test
    void anArcanaSaysHowMuchOfEachStatItGivesSoAPageCanBeAddedUp() {
        var result = catalog.read("VN", "vi-VN", null, null, false);

        assertThat(result.arcana()).singleElement().satisfies(arcana -> assertThat(arcana.stats())
                .containsExactly(new ReferenceStat("physical-lifesteal", 1.6, "PERCENT"),
                        new ReferenceStat("max-health", 30, null)));
        assertThat(result.items().getFirst().stats()).isEmpty();
    }

    /** A request for a reference list, which names the patch the game was played in. */
    private static boolean isList(String value) {
        return !value.contains("catalog-context") && !value.endsWith("/regions") && !value.contains("item-categories")
                && !value.contains("/removed");
    }

    private static String items() {
        return "{\"items\":[{\"id\":\"" + ITEM + "\",\"code\":\"item\",\"content\":{\"tier\":3,"
                + "\"categoryCode\":\"thu\",\"shopPositions\":[{\"categoryCode\":\"cong\",\"row\":9,\"column\":1},"
                + "{\"categoryCode\":\"thu\",\"row\":3,\"column\":2,\"variant\":null}],\"components\":["
                + "{\"itemId\":\"" + PART + "\",\"quantity\":1},{\"itemId\":\"" + OTHER_PART
                + "\",\"quantity\":2}]}}],\"totalElements\":1}";
    }

    /** The items of the first patch: a support item of one element, and an item the shop has no cell for yet. */
    private static String firstPatchItems() {
        return "{\"items\":[{\"id\":\"" + ITEM + "\",\"code\":\"liet-hoa\",\"content\":{\"tier\":3,"
                + "\"categoryCode\":\"phu-tro\",\"shopPositions\":[{\"categoryCode\":\"phu-tro\",\"row\":0,"
                + "\"column\":2,\"variant\":\"fire\"}]}},{\"id\":\"" + PART + "\",\"code\":\"new\",\"content\":{"
                + "\"tier\":3,\"categoryCode\":\"cong\",\"shopPositions\":[]}}],\"totalElements\":2}";
    }

    /** The items of a patch after the season: an item every patch holds, and one that came in with it. */
    private static String laterItems(UUID added) {
        return "{\"items\":[{\"id\":\"" + ITEM + "\",\"code\":\"later\",\"content\":{\"tier\":3}},{\"id\":\""
                + added + "\",\"code\":\"added\",\"content\":{\"tier\":3}}],\"totalElements\":2}";
    }

    private static String categories() {
        return "[{\"code\":\"cong\",\"displayOrder\":0,\"translations\":[{\"locale\":\"vi-VN\",\"name\":\"Công\"}],"
                + "\"icon\":null},{\"code\":\"thu\",\"displayOrder\":2,\"translations\":[{\"locale\":\"vi-VN\","
                + "\"name\":\"Thủ\"}],\"icon\":{\"currentVersion\":{\"url\":\"https://img.example/thu.png\"}}}]";
    }

    private static String body(String path, String query) {
        if (path.endsWith("regions")) {
            return "[{\"code\":\"VN\",\"available\":true},{\"code\":\"TH\",\"available\":false}]";
        }
        if (path.endsWith("catalog-context")) {
            return context();
        }
        if (path.endsWith("heroes") && query != null && query.contains("patchVariantId=" + NEXT)) {
            return "{\"context\":{\"region\":\"VN\"},\"page\":{\"items\":[{\"id\":\"" + NEW_HERO
                    + "\",\"code\":\"new-hero\",\"name\":\"New hero\"}],\"page\":0,\"size\":100,"
                    + "\"totalElements\":1}}";
        }
        if (path.endsWith("heroes")) {
            return "{\"context\":{\"region\":\"VN\"},\"page\":{\"items\":[{\"id\":\"" + HERO
                    + "\",\"code\":\"hero\",\"name\":\"Hero\",\"revisionId\":\"" + REVISION
                    + "\",\"parent\":{\"id\":\"" + HOLDER + "\",\"code\":\"holder\",\"formKey\":\"ad\"}"
                    + ",\"roles\":[\"MARKSMAN\"],\"positions\":[\"DRAGON\"],\"portrait\":{\"currentVersion\":"
                    + "{\"url\":\"https://img.example/hero-portrait.png\"}}}],\"page\":0,\"size\":100,"
                    + "\"totalElements\":1}}";
        }
        if (path.endsWith("hero-traits")) {
            return "{\"region\":\"VN\",\"traits\":[{\"code\":\"DASH\",\"heroes\":[{\"id\":\"" + HERO
                    + "\",\"code\":\"hero\"}]},{\"code\":\"STEALTH\",\"heroes\":[]}]}";
        }
        if (path.endsWith("item-categories")) {
            return categories();
        }
        if (path.endsWith("enchantments/removed")) {
            return "{\"items\":[{\"entry\":{\"id\":\"" + RETIRED_EMBLEM + "\",\"code\":\"ca-loi-va-hai\",\"content\":"
                    + "{\"tier\":3,\"branchCode\":\"thanh-khoi-nguyen\",\"activation\":\"PASSIVE\"}},"
                    + "\"removedInPatchVariantId\":\"" + UUID.randomUUID()
                    + "\",\"removedInPatchCode\":\"2021-07-06\"}],"
                    + "\"totalElements\":1}";
        }
        if (path.endsWith("items/removed")) {
            return "{\"items\":[{\"entry\":{\"id\":\"" + ITEM + "\",\"code\":\"item\",\"content\":{\"tier\":3}},"
                    + "\"removedInPatchCode\":\"2021-07-06\"}],\"totalElements\":1}";
        }
        if (path.endsWith("skins")) {
            return skins(query != null && query.contains("page=1") ? 60 : 0);
        }
        if (path.endsWith("items") && query != null && query.contains("patchVariantId=" + NEXT)) {
            return laterItems(NEW_ITEM);
        }
        if (path.endsWith("items") && query != null && query.contains("patchVariantId=" + STRAY)) {
            return laterItems(STRAY_ITEM);
        }
        if (path.endsWith("items")) {
            return query != null && query.contains("patchVariantId=" + FIRST) ? firstPatchItems() : items();
        }
        // Arcana are read without a patch, or at the patch of the later season.
        if (path.endsWith("arcana")
                && (query == null || !query.contains("patchVariantId") || query.contains("patchVariantId=" + NEXT))) {
            return arcana();
        }
        // Emblems are recorded at the latest patch of the season alone.
        if (path.endsWith("enchantments") && query != null && query.contains("patchVariantId=" + LATEST)) {
            return emblems();
        }
        return "{\"items\":[],\"totalElements\":0}";
    }

    /** One skin of a page of 61 skins, and one without a head, which is left out. */
    private static String skins(int first) {
        return "{\"page\":{\"items\":[{\"heroId\":\"" + HERO + "\",\"heroCode\":\"hero\",\"head\":{\"currentVersion\":"
                + "{\"url\":\"https://img.example/skin-" + first + ".png\"}}},{\"heroId\":\"" + HERO
                + "\",\"heroCode\":\"hero\",\"head\":null}],\"page\":" + first / 60 + ",\"size\":60,"
                + "\"totalElements\":61}}";
    }

    private static String arcana() {
        return "{\"items\":[{\"id\":\"" + ARCANA + "\",\"code\":\"tim-3-hut-mau-mau\",\"content\":{\"tier\":3,"
                + "\"color\":\"PURPLE\",\"stats\":[{\"key\":\"physical-lifesteal\",\"value\":1.6,\"unit\":\"PERCENT\"},"
                + "{\"key\":\"max-health\",\"value\":30}]}}],\"totalElements\":1}";
    }

    private static String emblems() {
        return "{\"items\":[{\"id\":\"" + EMBLEM + "\",\"code\":\"qua-cau-bang-suong\",\"content\":{\"tier\":1,"
                + "\"branchCode\":\"thanh-khoi-nguyen\",\"activation\":\"ACTIVE\"}}],\"totalElements\":1}";
    }

    private static String context() {
        String next = laterSeason
                ? ",{\"id\":\"" + NEXT_SEASON + "\",\"name\":\"S1 2027\",\"patches\":["
                        + patch(NEXT, UUID.randomUUID(), 4, RULESET) + ","
                        + patch(STRAY, UUID.randomUUID(), 5, UUID.randomUUID())
                        + "]}"
                : "";
        return "{\"current\":{\"rulesetId\":\"" + RULESET + "\"},\"seasons\":[{\"id\":\"" + SEASON
                + "\",\"name\":\"S4 2026\",\"patches\":[" + patch(FIRST, UUID.randomUUID(), 2, RULESET) + ","
                + patch(LATEST, LATEST_PATCH, 3, RULESET) + "]}" + next + "]}";
    }

    private static String patch(UUID id, UUID patchId, int ordinal, UUID ruleset) {
        return "{\"id\":\"" + id + "\",\"patchId\":\"" + patchId + "\",\"code\":\"patch-" + ordinal
                + "\",\"title\":\"Patch " + ordinal
                + "\",\"rulesetId\":\"" + ruleset + "\",\"ordinal\":" + ordinal + "}";
    }
}
