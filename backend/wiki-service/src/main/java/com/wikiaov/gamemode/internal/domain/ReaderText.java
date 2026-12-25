package com.wikiaov.gamemode.internal.domain;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks the words of a mode's content that readers see and that each language writes its own way: a string or a list of
 * strings. {@link ModeTexts} finds them by this mark.
 */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.RECORD_COMPONENT)
public @interface ReaderText {
}
