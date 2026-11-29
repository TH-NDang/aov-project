package com.wikiaov.hero.internal.slug.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Fills the missing hero slugs once the service is ready, after Flyway: the migration that created the slug tables
 * could not fold names, and a Wiki locale added later gets its slugs here. A problem never stops the service; the next
 * publication or startup tries again.
 */
@Component
class HeroSlugStartupFill {
    private static final Logger log = LoggerFactory.getLogger(HeroSlugStartupFill.class);

    private final HeroSlugs slugs;

    HeroSlugStartupFill(HeroSlugs slugs) {
        this.slugs = slugs;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void fill() {
        try {
            log.info("Hero slugs filled at startup: {} created", slugs.ensureMissingForAll());
        } catch (RuntimeException error) {
            log.warn("Hero slugs were not filled at startup", error);
        }
    }
}
