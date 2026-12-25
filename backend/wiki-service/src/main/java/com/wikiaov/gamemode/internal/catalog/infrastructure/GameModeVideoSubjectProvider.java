package com.wikiaov.gamemode.internal.catalog.infrastructure;

import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRevisionRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameModeRevision;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.RevisionState;
import com.wikiaov.video.VideoSubject;
import com.wikiaov.video.VideoSubjectKind;
import com.wikiaov.video.VideoSubjectName;
import com.wikiaov.video.VideoSubjectProvider;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Game modes as video subjects, for videos that show how a mode plays. A mode is named by its revisions, drafts
 * included, so an editor can attach videos before the mode is published.
 */
@Component
@RequiredArgsConstructor
public class GameModeVideoSubjectProvider implements VideoSubjectProvider {
    private final GameModeRepository modes;

    private final GameModeRevisionRepository revisions;

    @Override
    public Set<VideoSubjectKind> kinds() {
        return Set.of(VideoSubjectKind.GAME_MODE);
    }

    @Override
    @Transactional(readOnly = true)
    public boolean exists(VideoSubjectKind kind, UUID id, @Nullable String key) {
        return kind == VideoSubjectKind.GAME_MODE && key == null && modes.existsById(id);
    }

    @Override
    @Transactional(readOnly = true)
    public List<VideoSubject> subjects(String locale) {
        Map<UUID, String> codes = modes.findAll().stream()
                .collect(Collectors.toMap(GameMode::getId, GameMode::getCode));
        List<VideoSubjectName> names = revisions.findByStateNot(RevisionState.DISCARDED).stream()
                .filter(revision -> codes.containsKey(revision.getModeId()))
                .flatMap(revision -> names(revision, codes.get(revision.getModeId()))).toList();
        return VideoSubjectName.collapse(VideoSubjectKind.GAME_MODE, names, locale, Map.of());
    }

    /** The name a revision gives its mode in Vietnamese and in every language that has one. */
    private static Stream<VideoSubjectName> names(GameModeRevision revision, String code) {
        var content = revision.getContent();
        return Stream.concat(Stream.of(Map.entry(CatalogLocales.DEFAULT, content.name())),
                ModeTexts.words(content, content.name()).entrySet().stream())
                .map(name -> new VideoSubjectName(revision.getModeId(), code, name.getKey(), name.getValue(),
                        revision.getRevisionNo()));
    }
}
