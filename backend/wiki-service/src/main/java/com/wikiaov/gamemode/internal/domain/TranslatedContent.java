package com.wikiaov.gamemode.internal.domain;

import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * A document of a mode, written in Vietnamese, with its words in the other languages: the mode itself, its auto-chess
 * guide or its map.
 *
 * @param <C> the document
 */
public sealed interface TranslatedContent<C extends Record & TranslatedContent<C>>
        permits GameModeContent, AutoChessContent, MapGuideContent {

    /**
     * What each Vietnamese text says in the other languages, by locale. A text is found by its words and not by its
     * place, so moving a rule keeps its translation and rewording it leaves the old translation behind.
     */
    Map<String, Map<String, String>> translations();

    C withTranslations(Map<String, Map<String, String>> replacement);

    /** The text that tells what the document is about: a language that has it can read the document. */
    @Nullable
    String leadText();
}
