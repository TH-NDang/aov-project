package com.wikiaov.gamemode.internal.domain;

import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * A document of a mode with what the Wiki says for its texts: the mode itself, its auto-chess guide or its map. The texts
 * are Vietnamese and keep the game's own words where they come from the game.
 *
 * @param <C> the document
 */
public sealed interface TranslatedContent<C extends Record & TranslatedContent<C>>
        permits GameModeContent, AutoChessContent, MapGuideContent {

    /**
     * What each text says in the other languages, by locale, and under {@code vi-VN} how the Wiki says it in Vietnamese
     * when the game's words are hard to read. A text is found by its words and not by its place, so moving a rule keeps
     * what stands beside it, and a text the game has changed leaves all of it behind.
     */
    Map<String, Map<String, String>> translations();

    C withTranslations(Map<String, Map<String, String>> replacement);

    /** The text that tells what the document is about: a language that has it can read the document. */
    @Nullable
    String leadText();
}
