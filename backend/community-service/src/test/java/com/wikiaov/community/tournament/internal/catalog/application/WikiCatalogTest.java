package com.wikiaov.community.tournament.internal.catalog.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.catalog.infrastructure.WikiCatalogClient;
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
            PART = UUID.randomUUID(), OTHER_PART = UUID.randomUUID(), EMBLEM = UUID.randomUUID();
    private HttpServer server;
    private WikiCatalog catalog;
    private final List<String> requested = new ArrayList<>();

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        server.createContext("/api/wiki/v1/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            requested.add(exchange.getRequestURI().toString());
            String response = path.endsWith("regions")
                    ? "[{\"code\":\"VN\",\"available\":true},{\"code\":\"TH\",\"available\":false}]"
                    : path.endsWith("catalog-context")
                            ? context()
                            : path.endsWith("heroes")
                                    ? "{\"context\":{\"region\":\"VN\"},\"page\":{\"items\":[{\"id\":\"" + HERO
                                            + "\",\"code\":\"hero\",\"name\":\"Hero\",\"revisionId\":\"" + REVISION
                                            + "\"}],\"page\":0,\"size\":100,\"totalElements\":1}}"
                                    : path.endsWith("items")
                                            ? items()
                                            : path.endsWith("enchantments")
                                                    && exchange.getRequestURI().getQuery() != null
                                                    && exchange.getRequestURI().getQuery()
                                                            .contains("patchVariantId=" + LATEST)
                                                            ? emblems()
                                                            : "{\"items\":[],\"totalElements\":0}";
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
        assertThat(requested).filteredOn(value -> !value.contains("catalog-context") && !value.endsWith("/regions"))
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
    void undatedObservationDoesNotInventPatchAndKnownScopeCanOptIntoUndatedEntries() {
        var result = catalog.read("VN", "vi-VN", null, null, false);
        assertThat(result.resolvedContext().unknown()).isTrue();
        assertThat(result.resolvedContext().patchVariantId()).isNull();
        assertThat(requested).allMatch(value -> !value.contains("patchVariantId"));
        requested.clear();
        catalog.read("VN", "vi-VN", SEASON, FIRST, true);
        var lists = requested.stream()
                .filter(value -> !value.contains("catalog-context") && !value.endsWith("/regions")).toList();
        assertThat(lists).allMatch(value -> value.contains("includeUnscoped=true"));
        // Each list is read at the game's own patch first; only a list it holds nothing of goes on to a later one.
        assertThat(lists).filteredOn(value -> value.contains("patchVariantId=" + FIRST)).hasSize(5);
    }

    @Test
    void aWikiPatchIdResolvesToTheMarketsReleaseOfThatPatch() {
        var result = catalog.read("VN", "vi-VN", SEASON, LATEST_PATCH, false);

        assertThat(result.resolvedContext().patchVariantId()).isEqualTo(LATEST);
        assertThat(requested).filteredOn(value -> !value.contains("catalog-context") && !value.endsWith("/regions"))
                .allMatch(value -> value.contains("patchVariantId=" + LATEST));
    }

    @Test
    void aListThePatchHoldsNothingOfIsReadFromTheNextPatchOfTheSeasonThatHoldsIt() {
        var result = catalog.read("VN", "vi-VN", SEASON, FIRST, true);

        assertThat(result.resolvedContext().patchVariantId()).isEqualTo(FIRST);
        assertThat(result.enchantments()).extracting(reference -> reference.id()).containsExactly(EMBLEM);
        assertThat(result.enchantments().getFirst().branchCode()).isEqualTo("thanh-khoi-nguyen");
        assertThat(result.resolvedContext().borrowed()).singleElement().satisfies(list -> {
            assertThat(list.kind()).isEqualTo("enchantments");
            assertThat(list.patchVariantId()).isEqualTo(LATEST);
            assertThat(list.patchCode()).isEqualTo("patch-3");
        });
        // A list that no patch of the season holds stays empty, and is not named.
        assertThat(result.arcana()).isEmpty();
        assertThat(result.items()).isNotEmpty();
        assertThat(requested).filteredOn(value -> value.contains("/items?"))
                .allMatch(value -> value.contains("patchVariantId=" + FIRST));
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

    private static String items() {
        return "{\"items\":[{\"id\":\"" + ITEM + "\",\"code\":\"item\",\"content\":{\"tier\":3,\"components\":["
                + "{\"itemId\":\"" + PART + "\",\"quantity\":1},{\"itemId\":\"" + OTHER_PART
                + "\",\"quantity\":2}]}}],\"totalElements\":1}";
    }

    private static String emblems() {
        return "{\"items\":[{\"id\":\"" + EMBLEM + "\",\"code\":\"qua-cau-bang-suong\",\"content\":{\"tier\":1,"
                + "\"branchCode\":\"thanh-khoi-nguyen\",\"activation\":\"ACTIVE\"}}],\"totalElements\":1}";
    }

    private static String context() {
        return "{\"current\":{\"rulesetId\":\"" + RULESET + "\"},\"seasons\":[{\"id\":\"" + SEASON
                + "\",\"name\":\"S4 2026\",\"patches\":[" + patch(FIRST, UUID.randomUUID(), 2) + ","
                + patch(LATEST, LATEST_PATCH, 3) + "]}]}";
    }

    private static String patch(UUID id, UUID patchId, int ordinal) {
        return "{\"id\":\"" + id + "\",\"patchId\":\"" + patchId + "\",\"code\":\"patch-" + ordinal
                + "\",\"title\":\"Patch " + ordinal
                + "\",\"rulesetId\":\"" + RULESET + "\",\"ordinal\":" + ordinal + "}";
    }
}
