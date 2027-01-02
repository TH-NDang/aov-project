package com.wikiaov.hero.internal.skinfeature.domain;

/**
 * The glyph the game puts in front of a line of a skin's detail panel (ADR-064). The Wiki draws the same glyphs
 * ({@code SkinFeatureIcon}). Plain lines come in light blue, special ones in gold and exclusive ones, for a skin that
 * changes something besides the hero, in blue to pink.
 */
public enum SkinFeatureKind {
    /** Skill effects. */
    SKILL,
    /** Skill sounds. */
    SOUND,
    /** Voice lines. */
    VOICE,
    /** A lobby scene. */
    SCENE,
    /** The recall animation. */
    RECALL,
    /** An avatar frame. */
    FRAME,
    /** A lobby move or an entrance. */
    SPARKLE,
    /** A lobby animation. */
    DANCER,
    /** Battle visuals. */
    MASKS,
    /** The look itself; a special line, usually the first. */
    LOOK,
    /** A special line. */
    STAR,
    /** A special line. */
    SHADES,
    /** A special line. */
    BURST,
    /** A special pose. */
    POSE,
    /** A special line, marked with the word ACE. */
    ACE,
    /** An exclusive line: the skin changes the dragon. */
    WINGS,
    /** An exclusive line: the skin changes the jungle monsters. */
    MONSTER
}
