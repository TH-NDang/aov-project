package com.wikiaov.hero.internal.reference.application;

import com.wikiaov.hero.internal.application.response.HeroNamesView;
import com.wikiaov.hero.internal.reference.persistence.HeroReferenceRepository;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.terminology.AdminReferenceProvider.Row;
import com.wikiaov.terminology.CatalogNameOverlays;
import com.wikiaov.terminology.CatalogNameOverlays.StoredName;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The names of the published heroes in every language (ADR-082). A hero's profile is written in the Wiki's own
 * languages, so its names there come from the profile; the names other markets use come from the reference settings,
 * together with the former and short names of every language.
 */
@Service
@Transactional(readOnly = true)
public class HeroNames {
    private static final String KIND = "hero";

    private final HeroReferenceRepository references;
    private final CatalogNameOverlays stored;
    private final GameplayContexts contexts;
    private final Clock clock;

    public HeroNames(HeroReferenceRepository references, CatalogNameOverlays stored, GameplayContexts contexts,
            Clock clock) {
        this.references = references;
        this.stored = stored;
        this.contexts = contexts;
        this.clock = clock;
    }

    public HeroNamesView published(String region) {
        var at = clock.instant();
        var context = contexts.resolve(region, at);
        var ordinals = contexts.rulesetVariants(context.rulesetId()).stream()
                .collect(Collectors.toMap(variant -> variant.id(), variant -> variant.rulesetOrdinal()));

        var profiles = references.published(context, ordinals, at).stream()
                .filter(row -> row.name() != null && !row.name().isBlank())
                .collect(Collectors.groupingBy(Row::id, LinkedHashMap::new, Collectors.toList()));
        Map<UUID, List<StoredName>> others = stored.storedNames(KIND);

        return new HeroNamesView(region, profiles.entrySet().stream()
                .map(hero -> new HeroNamesView.Entry(hero.getKey(),
                        names(hero.getValue(), others.getOrDefault(hero.getKey(), List.of()))))
                .toList());
    }

    /**
     * The profile's names, Vietnamese first, then the stored names of the languages the profile lacks. A stored name
     * never replaces the profile's own; only its aliases are added there.
     */
    private static List<HeroNamesView.Name> names(List<Row> profile, List<StoredName> stored) {
        Map<String, StoredName> byLocale = stored.stream()
                .collect(Collectors.toMap(StoredName::locale, Function.identity(), (first, second) -> first));
        var names = new ArrayList<HeroNamesView.Name>();
        profile.stream().sorted(CatalogLocales.preference(CatalogLocales.DEFAULT, Row::locale)).forEach(row -> {
            var same = byLocale.remove(row.locale());
            names.add(new HeroNamesView.Name(row.locale(), row.name(), same == null ? List.of() : same.aliases()));
        });
        byLocale.values().stream().sorted(Comparator.comparing(StoredName::locale))
                .forEach(text -> names.add(new HeroNamesView.Name(text.locale(), text.name(), text.aliases())));
        return List.copyOf(names);
    }
}
