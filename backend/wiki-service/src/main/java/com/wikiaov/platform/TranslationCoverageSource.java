package com.wikiaov.platform;

import java.util.List;

/**
 * Module boundary for the translation coverage of the content one catalog owns. Each catalog module implements it; the
 * {@code query} module joins every implementation for the Admin translation page.
 */
public interface TranslationCoverageSource {
    /**
     * The entries readers can open, each read from its newest published revision, with the locales each text field is
     * written in. Drafts are not counted: a translation counts once it is published.
     */
    List<TranslationCoverage.Entry> translationCoverage();
}
