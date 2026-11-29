package com.wikiaov.spell.internal.slug.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Fills the missing spell slugs once the service is ready, after Flyway: the migration that created the slug
 * tables stored none, and a Wiki locale added later gets its slugs here. A problem never stops the service; the next
 * publication or startup tries again.
 */
@Component
class SpellSlugStartupFill {
    private static final Logger log = LoggerFactory.getLogger(SpellSlugStartupFill.class);

    private final SpellSlugs slugs;

    SpellSlugStartupFill(SpellSlugs slugs) {
        this.slugs = slugs;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void fill() {
        try {
            log.info("Spell slugs filled at startup: {} created", slugs.ensureMissingForAll());
        } catch (RuntimeException error) {
            log.warn("Spell slugs were not filled at startup", error);
        }
    }
}
