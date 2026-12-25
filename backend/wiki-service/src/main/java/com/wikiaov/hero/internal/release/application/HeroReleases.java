package com.wikiaov.hero.internal.release.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportReleasesCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportedRelease;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ReviewReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SaveReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SourceInput;
import com.wikiaov.hero.internal.release.persistence.HeroReleaseRepository;
import com.wikiaov.hero.internal.release.persistence.entity.HeroRelease;
import com.wikiaov.hero.internal.release.persistence.entity.HeroReleaseSource;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * When a hero and each of its skins came out in a market (ADR-053). Like the shop, it follows the game's calendar
 * rather than a patch, so a change applies at once without a draft. The skin library groups skins by these dates and the
 * hero's history shows the hero's own release when no recorded patch holds it.
 */
@Service
@Transactional(readOnly = true)
public class HeroReleases {
    /** The most releases one import carries. */
    public static final int MAX_IMPORT = 500;

    /** The most sources one release lists. */
    public static final int MAX_SOURCES = 8;

    private static final String AGGREGATE = CatalogAggregates.HERO_RELEASE;
    private static final String WEB_ADDRESS = "https?://[^\\s]+";
    private static final String MARKET = "[A-Z]{2,16}";

    private final HeroReleaseRepository releases;
    private final HeroIdentityRepository heroes;
    private final SkinIdentityRepository skins;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public HeroReleases(HeroReleaseRepository releases, HeroIdentityRepository heroes, SkinIdentityRepository skins,
            CurrentActor actors, AuditLog audit, Clock clock) {
        this.releases = releases;
        this.heroes = heroes;
        this.skins = skins;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public HeroReleaseView.Admin admin(UUID heroId, String region) {
        requireRegion(region);
        if (!heroes.existsById(heroId)) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }

        var rows = releases.findByHeroIdAndRegionCode(heroId, region);

        var hero = rows.stream().filter(row -> row.getSkinKey() == null).findFirst().map(HeroReleases::item)
                .orElse(null);
        var skinItems = rows.stream().filter(row -> row.getSkinKey() != null)
                .sorted(Comparator.comparing(HeroRelease::getSkinKey)).map(HeroReleases::item).toList();
        return new HeroReleaseView.Admin(region, hero, skinItems);
    }

    /** Every recorded release of a market, heroes' and skins', for Admin's review list. */
    @PreAuthorize("hasAuthority('catalog:read')")
    public HeroReleaseView.Market market(String region) {
        requireRegion(region);

        var items = releases.findByRegionCode(region).stream()
                .sorted(Comparator.comparing(HeroRelease::getHeroId)
                        .thenComparing(HeroRelease::getSkinKey, Comparator.nullsFirst(Comparator.naturalOrder())))
                .map(HeroReleases::item).toList();
        return new HeroReleaseView.Market(region, items);
    }

    /** Records or corrects the release of a hero, or of one of its skins when {@code skinKey} is given. */
    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public HeroReleaseView.Item save(UUID heroId, @Nullable String skinKey, String region, SaveReleaseCommand input) {
        requireRegion(region);
        var details = details(input.releasedOn(), input.datePrecision(), input.sources(), input.note());

        lockHero(heroId);
        requireSkin(heroId, skinKey);
        var existing = find(heroId, skinKey, region);
        var actor = actors.require();

        HeroRelease release;
        Long before = null;
        if (existing != null) {
            if (input.expectedVersion() == null || existing.getVersion() != input.expectedVersion()) {
                throw new ApiException(HeroErrorCode.HERO_RELEASE_CONFLICT,
                        "The release changed. Reload before saving.");
            }
            before = existing.getVersion();
            existing.correct(details, actor.issuer(), actor.subject(), clock.instant());
            release = existing;
        } else {
            if (input.expectedVersion() != null) {
                throw new ApiException(HeroErrorCode.HERO_RELEASE_NOT_FOUND,
                        "The release was removed. Reload before saving.");
            }
            release = HeroRelease.record(heroId, skinKey, region, details, actor.issuer(), actor.subject(),
                    clock.instant());
        }
        release.review(input.reviewed(), actor.issuer(), actor.subject(), clock.instant());
        var saved = releases.saveAndFlush(release);

        audit.record(new AuditEntry(actor, "HERO_RELEASE_SAVED", AGGREGATE, heroId, null, before, saved.getVersion(),
                null, metadata(skinKey, region)));
        return item(saved);
    }

    /** Marks a release as checked against its sources, or sends it back to wait for review; the date stays. */
    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public HeroReleaseView.Item review(UUID heroId, @Nullable String skinKey, String region,
            ReviewReleaseCommand input) {
        requireRegion(region);

        lockHero(heroId);
        var existing = find(heroId, skinKey, region);
        if (existing == null) {
            throw new ApiException(HeroErrorCode.HERO_RELEASE_NOT_FOUND, "This release was not found.");
        }
        if (existing.getVersion() != input.expectedVersion()) {
            throw new ApiException(HeroErrorCode.HERO_RELEASE_CONFLICT,
                    "The release changed. Reload before reviewing.");
        }
        var actor = actors.require();

        var before = existing.getVersion();
        existing.review(input.reviewed(), actor.issuer(), actor.subject(), clock.instant());
        var saved = releases.saveAndFlush(existing);

        audit.record(new AuditEntry(actor, "HERO_RELEASE_REVIEWED", AGGREGATE, heroId, null, before,
                saved.getVersion(), null, reviewMetadata(skinKey, region, input.reviewed())));
        return item(saved);
    }

    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public void remove(UUID heroId, @Nullable String skinKey, String region, long expectedVersion) {
        requireRegion(region);

        lockHero(heroId);
        var existing = find(heroId, skinKey, region);
        if (existing == null) {
            throw new ApiException(HeroErrorCode.HERO_RELEASE_NOT_FOUND, "This release was not found.");
        }
        if (existing.getVersion() != expectedVersion) {
            throw new ApiException(HeroErrorCode.HERO_RELEASE_CONFLICT,
                    "The release changed. Reload before removing it.");
        }

        releases.delete(existing);
        releases.flush();

        audit.record(new AuditEntry(actors.require(), "HERO_RELEASE_REMOVED", AGGREGATE, heroId, null,
                expectedVersion, null, null, metadata(skinKey, region)));
    }

    /**
     * Records many releases of one market at once. A release already recorded is corrected only when the import asks to
     * replace; one that already says the same is left alone, review included. What an import records or corrects waits
     * for review. Every hero is locked first, in a fixed order, so two imports never wait on each other in a circle.
     */
    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public HeroReleaseView.ImportResult importReleases(String region, ImportReleasesCommand input) {
        requireRegion(region);
        Map<Key, HeroRelease.Details> wanted = new LinkedHashMap<>();
        for (var row : input.releases()) {
            var key = new Key(row.heroId(), blankToNull(row.skinKey()));
            if (wanted.put(key, details(row)) != null) {
                throw HeroValidation.invalid("Each hero and skin appears once in an import.");
            }
        }

        var heroIds = wanted.keySet().stream().map(Key::heroId).distinct().sorted().toList();
        heroIds.forEach(this::lockHero);
        requireSkins(wanted.keySet());
        Map<Key, HeroRelease> recorded = new HashMap<>();
        releases.findByHeroIdInAndRegionCode(heroIds, region)
                .forEach(row -> recorded.put(new Key(row.getHeroId(), row.getSkinKey()), row));
        var actor = actors.require();
        var now = clock.instant();

        int created = 0;
        int updated = 0;
        int unchanged = 0;
        int skipped = 0;
        List<HeroRelease> changed = new ArrayList<>();
        Map<UUID, Integer> touched = new TreeMap<>();
        for (var entry : wanted.entrySet()) {
            var key = entry.getKey();
            var details = entry.getValue();
            var existing = recorded.get(key);
            if (existing == null) {
                changed.add(HeroRelease.record(key.heroId(), key.skinKey(), region, details, actor.issuer(),
                        actor.subject(), now));
                created++;
            } else if (existing.says(details)) {
                unchanged++;
                continue;
            } else if (input.replace()) {
                existing.correct(details, actor.issuer(), actor.subject(), now);
                changed.add(existing);
                updated++;
            } else {
                skipped++;
                continue;
            }
            touched.merge(key.heroId(), 1, Integer::sum);
        }
        releases.saveAllAndFlush(changed);

        touched.forEach((heroId, count) -> audit.record(new AuditEntry(actor, "HERO_RELEASES_IMPORTED", AGGREGATE,
                heroId, null, null, null, null, Map.of("region", region, "releases", count))));
        return new HeroReleaseView.ImportResult(created, updated, unchanged, skipped);
    }

    /** The hero's own release in a market, for its history; {@code null} until recorded. */
    public HeroReleaseView.@Nullable Public publishedHero(UUID heroId, String region) {
        if (!region.matches(MARKET)) {
            return null;
        }
        return releases.findHeroRelease(heroId, region).map(HeroReleases::published).orElse(null);
    }

    /** Every hero's own release in a market, for the hero library; a hero with none recorded has no entry. */
    public HeroReleaseView.Heroes publishedHeroes(String region) {
        requireRegion(region);

        var entries = releases.findByRegionCodeAndSkinKeyIsNullOrderByHeroId(region).stream()
                .map(row -> new HeroReleaseView.HeroEntry(row.getHeroId(), row.getReleasedOn(),
                        row.getDatePrecision(), row.mainSourceUrl()))
                .toList();
        return new HeroReleaseView.Heroes(region, entries);
    }

    /** The recorded release of each skin of these heroes in a market, keyed by hero and then skin. */
    public Map<UUID, Map<String, HeroReleaseView.Public>> publishedSkins(Collection<UUID> heroIds, String region) {
        if (heroIds.isEmpty() || !region.matches(MARKET)) {
            return Map.of();
        }

        Map<UUID, Map<String, HeroReleaseView.Public>> result = new HashMap<>();
        for (var row : releases.findByHeroIdInAndRegionCode(heroIds, region)) {
            if (row.getSkinKey() != null) {
                result.computeIfAbsent(row.getHeroId(), ignored -> new HashMap<>()).put(row.getSkinKey(),
                        published(row));
            }
        }
        return result;
    }

    /** The markets where each skin of these heroes was out by {@code day}, keyed by hero and then skin. */
    public Map<UUID, Map<String, Set<String>>> marketsWithSkins(Collection<UUID> heroIds, LocalDate day) {
        if (heroIds.isEmpty()) {
            return Map.of();
        }

        Map<UUID, Map<String, Set<String>>> result = new HashMap<>();
        for (var row : releases.findReleasedSkins(heroIds, day)) {
            result.computeIfAbsent(row.getHeroId(), ignored -> new HashMap<>())
                    .computeIfAbsent(row.getSkinKey(), ignored -> new HashSet<>()).add(row.getRegionCode());
        }
        return result;
    }

    private @Nullable HeroRelease find(UUID heroId, @Nullable String skinKey, String region) {
        return (skinKey == null
                ? releases.findHeroRelease(heroId, region)
                : releases.findByHeroIdAndSkinKeyAndRegionCode(heroId, skinKey, region)).orElse(null);
    }

    private HeroRelease.Details details(ImportedRelease row) {
        return details(row.releasedOn(), row.datePrecision(), row.sources(), row.note());
    }

    private static HeroRelease.Details details(LocalDate releasedOn,
            @Nullable HeroHistoryDatePrecision precision, @Nullable List<SourceInput> input, @Nullable String note) {
        List<HeroReleaseSource> sources = new ArrayList<>();
        for (var source : input == null ? List.<SourceInput>of() : input) {
            var url = source.url().strip();
            if (!url.matches(WEB_ADDRESS)) {
                throw HeroValidation.invalid("A source must be an http(s) link.");
            }
            if (sources.stream().anyMatch(listed -> listed.getUrl().equals(url))) {
                throw HeroValidation.invalid("Each source appears once in a release.");
            }
            sources.add(new HeroReleaseSource(source.kind(), url, blankToNull(source.note())));
        }
        return new HeroRelease.Details(releasedOn, precision == null ? HeroHistoryDatePrecision.DAY : precision,
                List.copyOf(sources), blankToNull(note));
    }

    /** Releases have no version of the hero's own: writers of one hero wait for each other on the hero row. */
    private void lockHero(UUID heroId) {
        if (heroes.lockById(heroId).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    private void requireSkin(UUID heroId, @Nullable String skinKey) {
        if (skinKey != null && !skins.existsById(new SkinIdentityRow.Key(heroId, skinKey))) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_NOT_FOUND, "Skin was not found.");
        }
    }

    private void requireSkins(Set<Key> keys) {
        var asked = keys.stream().filter(key -> key.skinKey() != null)
                .map(key -> new SkinIdentityRow.Key(key.heroId(), key.skinKey())).toList();
        Set<SkinIdentityRow.Key> found = new HashSet<>();
        skins.findAllById(asked).forEach(row -> found.add(row.getId()));
        var missing = asked.stream().filter(key -> !found.contains(key)).findFirst();
        if (missing.isPresent()) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_NOT_FOUND,
                    "Skin " + missing.get().skinKey + " was not found.");
        }
    }

    private static void requireRegion(String value) {
        if (value == null || !value.matches(MARKET)) {
            throw HeroValidation.invalid("Unknown market.");
        }
    }

    private static Map<String, Object> metadata(@Nullable String skinKey, String region) {
        return skinKey == null ? Map.of("region", region) : Map.of("region", region, "skinKey", skinKey);
    }

    private static Map<String, Object> reviewMetadata(@Nullable String skinKey, String region, boolean reviewed) {
        Map<String, Object> metadata = new HashMap<>(metadata(skinKey, region));
        metadata.put("reviewed", reviewed);
        return metadata;
    }

    private static HeroReleaseView.Item item(HeroRelease row) {
        var sources = row.getSources().stream()
                .map(source -> new HeroReleaseView.Source(source.getKind(), source.getUrl(), source.getNote()))
                .toList();
        return new HeroReleaseView.Item(row.getHeroId(), row.getSkinKey(), row.getReleasedOn(),
                row.getDatePrecision(), sources, row.getNote(), row.getReviewedAt(), row.getVersion(),
                row.getUpdatedAt());
    }

    private static HeroReleaseView.Public published(HeroRelease row) {
        return new HeroReleaseView.Public(row.getReleasedOn(), row.getDatePrecision(), row.mainSourceUrl());
    }

    private static @Nullable String blankToNull(@Nullable String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private record Key(
            UUID heroId,
            @Nullable String skinKey
    ) {
        Key {
            Objects.requireNonNull(heroId, "heroId");
        }
    }
}
