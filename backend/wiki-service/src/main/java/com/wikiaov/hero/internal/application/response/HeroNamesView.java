package com.wikiaov.hero.internal.application.response;

import java.util.List;
import java.util.UUID;

/** What every hero of a market is called in each language, so a hero is found by the name it has elsewhere. */
public record HeroNamesView(
        String region,
        List<Entry> heroes
) {
    public record Entry(
            UUID heroId,
            List<Name> names
    ) {
    }

    public record Name(
            String locale,
            String name,
            /** Other names in the same language: a former name such as "Batman" of Kaine, or a short one. */
            List<String> aliases
    ) {
    }
}
