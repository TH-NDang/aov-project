package com.wikiaov.community.community.internal.library.application;

import com.wikiaov.community.community.internal.library.domain.GameList;
import com.wikiaov.community.community.internal.library.domain.PlayerView;
import com.wikiaov.community.community.internal.library.domain.PlayerWords;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.domain.VideoGame;
import com.wikiaov.community.community.internal.library.persistence.LibraryVideoRecord;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import org.jspecify.annotations.Nullable;

/**
 * Tells which heroes a stored video shows: first those its title names, then the one of every game its description
 * lists, or those a player's-view video without such a list names in words (ADR-105). Heroes an editor chose stay; the
 * games are read either way, for they say where each hero starts.
 */
final class HeroTags {
    private HeroTags() {
    }

    /**
     * Keeps what the description says about the heroes, still to be read with {@link #read}, and about the match;
     * whether that changed. The title is the one the video has now.
     */
    static boolean keep(LibraryVideoRecord row, @Nullable String description) {
        var games = GameList.of(description);
        var words = PlayerWords.of(row.getTitle(), description);
        boolean playerView = PlayerView.is(row.getTitle(), description);
        boolean relisted = !games.equals(row.getGames().stream().map(game -> game.withHero(null)).toList());
        if (relisted) {
            row.setGames(new ArrayList<>(games));
        }
        boolean reworded = !Objects.equals(words, row.getPlayerWords()) || playerView != row.isPlayerView();
        row.setPlayerWords(words);
        row.setPlayerView(playerView);
        return relisted || reworded;
    }

    /** Reads the heroes of a video again; whether anything about them changed. */
    static boolean read(LibraryVideoRecord row, TitleReading reading) {
        var games = row.getGames().stream()
                .map(game -> game.withHero(reading.heroes(game.pick()).stream().findFirst().orElse(null))).toList();
        boolean changed = !games.equals(row.getGames());
        if (changed) {
            row.setGames(new ArrayList<>(games));
        }

        if (!row.isHeroesByEditor()) {
            var heroes = new LinkedHashSet<>(reading.heroes(row.getTitle()));
            games.stream().map(VideoGame::heroId).filter(Objects::nonNull).forEach(heroes::add);
            if (games.isEmpty() && row.getPlayerWords() != null) {
                heroes.addAll(reading.heroes(row.getPlayerWords()));
            }
            if (!List.copyOf(heroes).equals(row.getHeroIds())) {
                row.setHeroIds(new ArrayList<>(heroes));
                changed = true;
            }
        }
        return changed;
    }
}
