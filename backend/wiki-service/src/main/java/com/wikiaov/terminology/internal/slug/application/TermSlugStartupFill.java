package com.wikiaov.terminology.internal.slug.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Fills the missing glossary term slugs once the service is ready, after Flyway: the migration that created the slug
 * tables could not fold names, and a Wiki locale added later gets its slugs here. A problem never stops the service;
 * the next settings save or startup tries again.
 */
@Component
class TermSlugStartupFill {
    private static final Logger log = LoggerFactory.getLogger(TermSlugStartupFill.class);

    private final TermSlugs slugs;

    TermSlugStartupFill(TermSlugs slugs) {
        this.slugs = slugs;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void fill() {
        try {
            log.info("Term slugs filled at startup: {} created", slugs.ensureMissingForAll());
        } catch (RuntimeException error) {
            log.warn("Term slugs were not filled at startup", error);
        }
    }
}
