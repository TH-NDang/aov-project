package com.wikiaov.gamemode.internal.web;

import com.wikiaov.gamemode.internal.application.response.GameModeViews.CardList;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.Insights;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicGuide;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicLineup;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMap;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMode;
import com.wikiaov.gamemode.internal.catalog.application.GameModeCatalog;
import com.wikiaov.gamemode.internal.guide.application.AutoChessGuides;
import com.wikiaov.gamemode.internal.lineup.application.LineupInteractions;
import com.wikiaov.gamemode.internal.mapguide.application.MapGuides;
import com.wikiaov.gamemode.internal.mapguide.application.ReliefPictures;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT + "/game-modes")
public class GameModePublicController implements GameModePublicApi {

    private final GameModeCatalog catalog;

    private final AutoChessGuides guides;

    private final LineupInteractions lineups;

    private final MapGuides maps;

    private final ReliefPictures reliefPictures;

    public GameModePublicController(GameModeCatalog catalog, AutoChessGuides guides, LineupInteractions lineups,
            MapGuides maps, ReliefPictures reliefPictures) {
        this.catalog = catalog;
        this.guides = guides;
        this.lineups = lineups;
        this.maps = maps;
        this.reliefPictures = reliefPictures;
    }

    @Override
    @GetMapping(version = "1")
    public CardList list(@RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("locale"));
        return catalog.cards(locale);
    }

    @Override
    @GetMapping(path = "/{code}", version = "1")
    public PublicMode read(@PathVariable String code,
            @RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("locale"));
        return catalog.published(code, locale);
    }

    @Override
    @GetMapping(path = "/{code}/auto-chess", version = "1")
    public PublicGuide guide(@PathVariable String code,
            @RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("locale"));
        return guides.published(code, locale);
    }

    @Override
    @GetMapping(path = "/{code}/map", version = "1")
    public PublicMap map(@PathVariable String code,
            @RequestParam(defaultValue = CatalogLocales.DEFAULT) String locale, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("locale"));
        return maps.published(code, locale);
    }

    @Override
    @GetMapping(path = "/{code}/map/relief-pictures/{assetId}", version = "1")
    public ResponseEntity<byte[]> reliefPicture(@PathVariable String code, @PathVariable UUID assetId,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        var picture = reliefPictures.read(code, assetId);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePublic())
                .eTag("\"" + picture.versionId() + "\"")
                .contentType(MediaType.parseMediaType(picture.mimeType()))
                .body(picture.content());
    }

    @Override
    @GetMapping(path = "/{code}/auto-chess/lineups", version = "1")
    public PageSlice<PublicLineup> lineups(@PathVariable String code,
            @RequestParam(defaultValue = "popular") String sort, @RequestParam(required = false) String unit,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("sort", "unit", "page", "size"));
        return lineups.community(code, sort, unit, page, size);
    }

    @Override
    @GetMapping(path = "/{code}/auto-chess/insights", version = "1")
    public Insights insights(@PathVariable String code, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return lineups.insights(code);
    }
}
