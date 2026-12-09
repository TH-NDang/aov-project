package com.wikiaov.gamemode.internal.catalog.infrastructure;

import com.wikiaov.gamemode.internal.application.response.GameModeViews;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRevisionRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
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
                .map(revision -> new VideoSubjectName(revision.getModeId(), codes.get(revision.getModeId()),
                        GameModeViews.CONTENT_LOCALE, revision.getContent().name(), revision.getRevisionNo()))
                .toList();
        return VideoSubjectName.collapse(VideoSubjectKind.GAME_MODE, names, locale, Map.of());
    }
}
