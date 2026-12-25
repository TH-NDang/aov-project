package com.wikiaov.hero.internal.skinfeature.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.ImportFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.LineInput;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.SaveFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.persistence.SkinFeatureListRepository;
import com.wikiaov.hero.internal.skinfeature.persistence.entity.SkinFeatureLine;
import com.wikiaov.hero.internal.skinfeature.persistence.entity.SkinFeatureList;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The lines a skin's detail panel lists in the game, each with its glyph (ADR-064). Like the shop and release dates, it
 * follows the game rather than a patch, so a change applies at once without a draft. The Wiki shows them in the skin
 * card. A list without lines records that the game shows no panel for the skin, which differs from a skin nobody has
 * recorded yet. A list marked almost none tells readers, above its lines, that the skin has almost no effects.
 */
@Service
@Transactional(readOnly = true)
public class SkinFeatures {
    /** The most lines one skin lists; the longest panel seen in the game has ten. */
    public static final int MAX_LINES = 16;

    /** The longest line, in characters. */
    public static final int MAX_TEXT = 200;

    /** The most skins one import carries. */
    public static final int MAX_IMPORT = 500;

    private static final String AGGREGATE = CatalogAggregates.HERO_SKIN_FEATURES;
    private static final String MARKET = "[A-Z]{2,16}";

    private final SkinFeatureListRepository lists;
    private final HeroIdentityRepository heroes;
    private final SkinIdentityRepository skins;
    private final HeroQueries queries;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public SkinFeatures(SkinFeatureListRepository lists, HeroIdentityRepository heroes, SkinIdentityRepository skins,
            HeroQueries queries, CurrentActor actors, AuditLog audit, Clock clock) {
        this.lists = lists;
        this.heroes = heroes;
        this.skins = skins;
        this.queries = queries;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public SkinFeatureView.Admin admin(UUID heroId, String region) {
        requireRegion(region);
        requireHero(heroId);

        var items = lists.findByHeroIdAndRegionCodeOrderBySkinKey(heroId, region).stream().map(SkinFeatures::item)
                .toList();
        return new SkinFeatureView.Admin(region, items);
    }

    /** What readers see for one published hero: each skin recorded in the market. */
    public SkinFeatureView.Public published(UUID heroId, String region) {
        requireRegion(region);
        requireHero(heroId);
        if (queries.currentRevisionIds(Set.of(heroId), clock.instant()).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "The hero is not published.");
        }

        var entries = lists.findByHeroIdAndRegionCodeOrderBySkinKey(heroId, region).stream()
                .map(list -> new SkinFeatureView.PublicSkin(list.getSkinKey(), lines(list), list.isAlmostNone()))
                .toList();
        return new SkinFeatureView.Public(region, entries);
    }

    /** Records or rewrites every line of one skin's panel. */
    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public SkinFeatureView.Item save(UUID heroId, String skinKey, String region, SaveFeaturesCommand input) {
        requireRegion(region);
        var lines = lines(input.lines());
        requireLinesToMark(lines, input.almostNone());

        lockHero(heroId);
        requireSkin(heroId, skinKey);
        var existing = lists.findByHeroIdAndSkinKeyAndRegionCode(heroId, skinKey, region).orElse(null);
        var actor = actors.require();

        SkinFeatureList list;
        Long before = null;
        if (existing != null) {
            if (input.expectedVersion() == null || existing.getVersion() != input.expectedVersion()) {
                throw new ApiException(HeroErrorCode.HERO_SKIN_FEATURES_CONFLICT,
                        "The skin's lines changed. Reload before saving.");
            }
            before = existing.getVersion();
            existing.rewrite(lines, almostNone(lines, input.almostNone(), existing), actor.issuer(), actor.subject(),
                    clock.instant());
            list = existing;
        } else {
            if (input.expectedVersion() != null) {
                throw new ApiException(HeroErrorCode.HERO_SKIN_FEATURES_NOT_FOUND,
                        "The skin's lines were removed. Reload before saving.");
            }
            list = SkinFeatureList.record(heroId, skinKey, region, lines, almostNone(lines, input.almostNone(), null),
                    actor.issuer(), actor.subject(), clock.instant());
        }
        var saved = lists.saveAndFlush(list);

        audit.record(new AuditEntry(actor, "HERO_SKIN_FEATURES_SAVED", AGGREGATE, heroId, null, before,
                saved.getVersion(), null, Map.of("region", region, "skinKey", skinKey, "lines", lines.size(),
                        "almostNone", saved.isAlmostNone())));
        return item(saved);
    }

    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public void remove(UUID heroId, String skinKey, String region, long expectedVersion) {
        requireRegion(region);

        lockHero(heroId);
        var existing = lists.findByHeroIdAndSkinKeyAndRegionCode(heroId, skinKey, region)
                .orElseThrow(() -> new ApiException(HeroErrorCode.HERO_SKIN_FEATURES_NOT_FOUND,
                        "This skin has no lines recorded."));
        if (existing.getVersion() != expectedVersion) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_FEATURES_CONFLICT,
                    "The skin's lines changed. Reload before removing them.");
        }

        lists.delete(existing);
        lists.flush();

        audit.record(new AuditEntry(actors.require(), "HERO_SKIN_FEATURES_REMOVED", AGGREGATE, heroId, null,
                expectedVersion, null, null, Map.of("region", region, "skinKey", skinKey)));
    }

    /**
     * Records the panels of many skins of one market at once. A list already recorded is rewritten only when the import
     * asks to replace; one that already says the same is left alone. Every hero is locked first, in a fixed order, so
     * two imports never wait on each other in a circle.
     */
    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public SkinFeatureView.ImportResult importFeatures(String region, ImportFeaturesCommand input) {
        requireRegion(region);
        Map<SkinIdentityRow.Key, WantedList> wanted = new LinkedHashMap<>();
        for (var row : input.skins()) {
            var key = new SkinIdentityRow.Key(row.heroId(), row.skinKey().strip());
            var lines = lines(row.lines());
            requireLinesToMark(lines, row.almostNone());
            if (wanted.put(key, new WantedList(lines, row.almostNone())) != null) {
                throw HeroValidation.invalid("Each skin appears once in an import.");
            }
        }

        var heroIds = wanted.keySet().stream().map(key -> key.heroId).distinct().sorted().toList();
        heroIds.forEach(this::lockHero);
        requireSkins(wanted.keySet());
        Map<SkinIdentityRow.Key, SkinFeatureList> recorded = new HashMap<>();
        lists.findByHeroIdInAndRegionCode(heroIds, region)
                .forEach(list -> recorded.put(new SkinIdentityRow.Key(list.getHeroId(), list.getSkinKey()), list));
        var actor = actors.require();
        var now = clock.instant();

        int created = 0;
        int updated = 0;
        int unchanged = 0;
        int skipped = 0;
        List<SkinFeatureList> changed = new ArrayList<>();
        Map<UUID, Integer> touched = new TreeMap<>();
        for (var entry : wanted.entrySet()) {
            var key = entry.getKey();
            var lines = entry.getValue().lines();
            var existing = recorded.get(key);
            boolean almostNone = almostNone(lines, entry.getValue().almostNone(), existing);
            if (existing == null) {
                changed.add(SkinFeatureList.record(key.heroId, key.skinKey, region, lines, almostNone, actor.issuer(),
                        actor.subject(), now));
                created++;
            } else if (existing.says(lines, almostNone)) {
                unchanged++;
                continue;
            } else if (input.replace()) {
                existing.rewrite(lines, almostNone, actor.issuer(), actor.subject(), now);
                changed.add(existing);
                updated++;
            } else {
                skipped++;
                continue;
            }
            touched.merge(key.heroId, 1, Integer::sum);
        }
        lists.saveAllAndFlush(changed);

        touched.forEach((heroId, count) -> audit.record(new AuditEntry(actor, "HERO_SKIN_FEATURES_IMPORTED",
                AGGREGATE, heroId, null, null, null, null, Map.of("region", region, "skins", count))));
        return new SkinFeatureView.ImportResult(created, updated, unchanged, skipped);
    }

    /** What an import asks for one skin: its lines and, unless it leaves the recorded one alone, the mark. */
    private record WantedList(
            List<SkinFeatureLine> lines,
            @Nullable Boolean almostNone
    ) {
    }

    /** The mark to store: what was asked, else what was recorded. A skin without lines has none, not almost none. */
    private static boolean almostNone(List<SkinFeatureLine> lines, @Nullable Boolean asked,
            @Nullable SkinFeatureList existing) {
        if (lines.isEmpty()) {
            return false;
        }
        return asked != null ? asked : existing != null && existing.isAlmostNone();
    }

    private static void requireLinesToMark(List<SkinFeatureLine> lines, @Nullable Boolean almostNone) {
        if (lines.isEmpty() && Boolean.TRUE.equals(almostNone)) {
            throw HeroValidation.invalid("A skin without lines has no effects, so it cannot have almost none.");
        }
    }

    /** Lines as stored: words tidied, and no original kept for a line that gives a blank one. */
    private static List<SkinFeatureLine> lines(List<LineInput> input) {
        if (input.size() > MAX_LINES) {
            throw HeroValidation.invalid("A skin lists at most " + MAX_LINES + " lines.");
        }
        List<SkinFeatureLine> lines = new ArrayList<>();
        for (var line : input) {
            var text = tidied(line.text());
            var translatedFrom = tidied(line.translatedFrom());
            if (text.isEmpty() || text.length() > MAX_TEXT || translatedFrom.length() > MAX_TEXT) {
                throw HeroValidation.invalid("Each line has between 1 and " + MAX_TEXT + " characters.");
            }
            lines.add(new SkinFeatureLine(line.kind(), text, translatedFrom.isEmpty() ? null : translatedFrom));
        }
        return List.copyOf(lines);
    }

    /** Words trimmed, inner runs of spaces made one; empty when there are none. */
    private static String tidied(@Nullable String words) {
        return words == null ? "" : words.strip().replaceAll("\\s+", " ");
    }

    private static List<SkinFeatureView.Line> lines(SkinFeatureList list) {
        return list.getLines().stream()
                .map(line -> new SkinFeatureView.Line(line.getKind(), line.getText(), line.getTranslatedFrom()))
                .toList();
    }

    private static SkinFeatureView.Item item(SkinFeatureList list) {
        return new SkinFeatureView.Item(list.getHeroId(), list.getSkinKey(), lines(list), list.isAlmostNone(),
                list.getVersion(), list.getUpdatedAt());
    }

    /** Lists have no version of the hero's own: writers of one hero wait for each other on the hero row. */
    private void lockHero(UUID heroId) {
        if (heroes.lockById(heroId).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    private void requireHero(UUID heroId) {
        if (!heroes.existsById(heroId)) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    private void requireSkin(UUID heroId, String skinKey) {
        if (!skins.existsById(new SkinIdentityRow.Key(heroId, skinKey))) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_NOT_FOUND, "Skin was not found.");
        }
    }

    private void requireSkins(Set<SkinIdentityRow.Key> keys) {
        Set<SkinIdentityRow.Key> found = new HashSet<>();
        skins.findAllById(List.copyOf(keys)).forEach(row -> found.add(row.getId()));
        var missing = keys.stream().filter(key -> !found.contains(key)).findFirst();
        if (missing.isPresent()) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_NOT_FOUND,
                    "Skin " + missing.get().skinKey + " was not found.");
        }
    }

    /** The market comes from the query string, so a wrong one is a bad query rather than bad content. */
    private static void requireRegion(@Nullable String value) {
        if (value == null || !value.matches(MARKET)) {
            throw HeroValidation.badQuery("Use a market code such as VN.");
        }
    }
}
