package com.wikiaov.gamemode.internal.catalog.application;

import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRevisionRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.gamemode.internal.domain.TranslatedContent;
import com.wikiaov.gamemode.internal.guide.persistence.AutoChessRevisionRepository;
import com.wikiaov.gamemode.internal.mapguide.persistence.MapGuideRevisionRepository;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverage.Area;
import com.wikiaov.platform.TranslationCoverage.Entry;
import com.wikiaov.platform.TranslationCoverageSource;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The translation coverage of game modes: the texts of the mode, guide and map readers have now. Each rule, item or
 * place is an entry of its own, whose {@code partKey} says where it stands: {@code rules[2]},
 * {@code auto-chess/units[4]}, {@code map/objects[0]}. A text that a document repeats is listed once.
 */
@Service
@Transactional(readOnly = true)
public class GameModeTranslationCoverage implements TranslationCoverageSource {
    private static final String GUIDE = "auto-chess";
    private static final String MAP = "map";

    private final GameModeRepository modes;
    private final GameModeRevisionRepository revisions;
    private final AutoChessRevisionRepository guides;
    private final MapGuideRevisionRepository maps;

    public GameModeTranslationCoverage(GameModeRepository modes, GameModeRevisionRepository revisions,
            AutoChessRevisionRepository guides, MapGuideRevisionRepository maps) {
        this.modes = modes;
        this.revisions = revisions;
        this.guides = guides;
        this.maps = maps;
    }

    @Override
    public List<Entry> translationCoverage() {
        var byId = modes.findAll().stream().collect(Collectors.toMap(GameMode::getId, Function.identity()));
        var withGuide = new HashSet<>(guides.publishedModeIds(byId.keySet()));
        var withMap = new HashSet<>(maps.publishedModeIds(byId.keySet()));

        var entries = new ArrayList<Entry>();
        revisions.latestPublished().stream()
                .sorted(Comparator.comparing(revision -> byId.get(revision.getModeId()).getCode()))
                .forEach(revision -> {
                    var mode = byId.get(revision.getModeId());
                    var content = revision.getContent();
                    entries.addAll(entries(mode, revision.getId(), null, content));
                    if (withGuide.contains(mode.getId()) && "AUTO_CHESS".equals(content.guideKind())) {
                        guides.findFirstByModeIdAndStateOrderByRevisionNoDesc(mode.getId(), RevisionState.PUBLISHED)
                                .ifPresent(guide -> entries
                                        .addAll(entries(mode, guide.getId(), GUIDE, guide.getContent())));
                    }
                    if (withMap.contains(mode.getId())) {
                        maps.findFirstByModeIdAndStateOrderByRevisionNoDesc(mode.getId(), RevisionState.PUBLISHED)
                                .ifPresent(map -> entries.addAll(entries(mode, map.getId(), MAP, map.getContent())));
                    }
                });
        return entries;
    }

    private static <C extends Record & TranslatedContent<C>> List<Entry> entries(GameMode mode, UUID revisionId,
            @Nullable String document, C content) {
        var entries = new ArrayList<Entry>();
        var listed = new HashSet<String>();
        for (var part : ModeTexts.parts(content)) {
            var fresh = part.texts().entrySet().stream().filter(text -> listed.add(text.getValue())).toList();
            if (fresh.isEmpty()) {
                continue;
            }
            var texts = TranslationCoverage.texts(fresh.stream().map(text -> text.getKey()).toArray(String[]::new));
            for (var text : fresh) {
                texts.put(CatalogLocales.DEFAULT, text.getKey(), text.getValue());
                ModeTexts.words(content, text.getValue())
                        .forEach((locale, words) -> texts.put(locale, text.getKey(), words));
            }
            entries.add(new Entry(Area.GAME_MODE, mode.getId(), mode.getCode(), place(document, part.path()),
                    part.name(), revisionId, texts.fields()));
        }
        return entries;
    }

    private static @Nullable String place(@Nullable String document, @Nullable String path) {
        return document == null ? path : path == null ? document : document + "/" + path;
    }
}
