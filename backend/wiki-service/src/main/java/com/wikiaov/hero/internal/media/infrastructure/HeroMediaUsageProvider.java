package com.wikiaov.hero.internal.media.infrastructure;

import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.media.persistence.HeroMediaUsageRepository;
import com.wikiaov.hero.internal.media.persistence.HeroMediaUsageRepository.OwnerName;
import com.wikiaov.hero.internal.media.persistence.HeroMediaUsageRepository.PartName;
import com.wikiaov.hero.internal.media.persistence.HeroMediaUsageRepository.Usage;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class HeroMediaUsageProvider implements MediaUsageProvider {
    private static final UUID ANY_ASSET = new UUID(0, 0);
    private static final String DISPLAY_LOCALE = CatalogLocales.DEFAULT;

    private final HeroMediaUsageRepository repository;
    private final HeroQueries queries;
    private final Clock clock;

    public HeroMediaUsageProvider(HeroMediaUsageRepository repository, HeroQueries queries, Clock clock) {
        this.repository = repository;
        this.queries = queries;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MediaUsage> findUsages(UUID assetId) {
        var rows = repository.findUsages(assetId, false);
        var usages = usages(rows, current(rows));
        var names = names(usages.stream().map(MediaUsage::revisionId).collect(Collectors.toSet()));

        return usages.stream().map(names::on).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        var rows = repository.findUsages(ANY_ASSET, true);
        var current = current(rows);
        // Past revisions are most of the rows and stay unnamed: a list says where an image is used now.
        var names = names(rows.stream()
                .filter(row -> row.getState() == RevisionState.DRAFT || current.contains(row.getRevisionId()))
                .map(Usage::getRevisionId).collect(Collectors.toSet()));

        return rows.stream().collect(Collectors.groupingBy(Usage::getAssetId, Collectors.collectingAndThen(
                Collectors.toList(), asset -> usages(asset, current).stream().map(names::on).toList())));
    }

    private Set<UUID> current(List<Usage> rows) {
        var heroes = rows.stream().map(Usage::getHeroId).collect(Collectors.toSet());
        return heroes.isEmpty() ? Set.of() : queries.currentRevisionIds(heroes, clock.instant());
    }

    /** One entry per place in a revision; a main image also listed among the options stays shown. */
    private static List<MediaUsage> usages(List<Usage> rows, Set<UUID> current) {
        Map<String, MediaUsage> places = new LinkedHashMap<>();
        for (var row : rows) {
            var usage = new MediaUsage("HERO", "HERO", row.getHeroId(), row.getRevisionId(), row.getRole(),
                    row.getState() == RevisionState.DRAFT
                            ? MediaUsageScope.DRAFT
                            : current.contains(row.getRevisionId())
                                    ? MediaUsageScope.CURRENT
                                    : MediaUsageScope.HISTORICAL,
                    Boolean.TRUE.equals(row.getShown()), null, null);
            places.merge(row.getRevisionId() + ":" + row.getRole(), usage,
                    (first, second) -> first.shown() ? first : second);
        }

        return List.copyOf(places.values());
    }

    private Names names(Set<UUID> revisions) {
        return revisions.isEmpty()
                ? new Names(Map.of(), Map.of(), Map.of())
                : new Names(preferred(repository.heroNames(revisions), OwnerName::getRevisionId),
                        preferred(repository.skinNames(revisions), HeroMediaUsageProvider::partId),
                        preferred(repository.skillNames(revisions), HeroMediaUsageProvider::partId));
    }

    private static String partId(PartName name) {
        return name.getRevisionId() + ":" + name.getPartKey();
    }

    /** Vietnamese first, then the catalog fallback order, so a place keeps its name between requests. */
    private static <K, T extends OwnerName> Map<K, String> preferred(List<T> names, Function<T, K> key) {
        Comparator<OwnerName> order = CatalogLocales.preference(DISPLAY_LOCALE, OwnerName::getLocale);

        return names.stream().collect(Collectors.groupingBy(key,
                Collectors.collectingAndThen(Collectors.minBy(order), best -> best
                        .orElseThrow(() -> new IllegalStateException("A grouped place has no name.")).getName())));
    }

    /** What the heroes of some revisions, their skins and their skills are called. */
    private record Names(
            Map<UUID, String> heroes,
            Map<String, String> skins,
            Map<String, String> skills
    ) {

        MediaUsage on(MediaUsage usage) {
            var role = usage.propertyRole();
            int colon = role.indexOf(':');
            var part = usage.revisionId() + ":" + role.substring(colon + 1);

            return usage.named(heroes.get(usage.revisionId()),
                    colon < 0 ? null : role.startsWith("SKIN_") ? skins.get(part) : skills.get(part));
        }
    }
}
