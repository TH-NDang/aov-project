package com.wikiaov.hero.internal.skins.application;

import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
import com.wikiaov.hero.internal.application.response.HeroShopView;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Acquisition;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Badge;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Entry;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Filter;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView.Group;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.catalog.application.HeroReadMoments;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.hero.internal.shop.application.HeroShop;
import com.wikiaov.hero.internal.shop.application.SkinMarkets;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.BadgeText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Candidate;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.GroupText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.ProfileText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Skin;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.SkinText;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PageSlice;
import java.text.Normalizer;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class PublicSkinCatalog {
    /** The largest page of the public skin library (03, public skin catalog). */
    public static final int MAX_PAGE_SIZE = 60;

    private final PublicSkinCatalogRepository repository;
    private final MediaAssets media;
    private final Clock clock;
    private final HeroForms forms;
    private final HeroReadMoments moments;
    private final HeroShop shop;
    private final HeroReleases releases;
    private final SkinMarkets markets;

    public PublicSkinCatalog(PublicSkinCatalogRepository repository, MediaAssets media, Clock clock, HeroForms forms,
            HeroReadMoments moments, HeroShop shop, HeroReleases releases, SkinMarkets markets) {
        this.repository = repository;
        this.media = media;
        this.clock = clock;
        this.forms = forms;
        this.moments = moments;
        this.shop = shop;
        this.releases = releases;
        this.markets = markets;
    }

    public PublicSkinCatalogView read(String region, String locale, String q, String hero, String rarity, int page,
            int size) {
        return read(region, locale, q, hero, rarity, page, size, null, null, false);
    }

    public PublicSkinCatalogView read(String region, String locale, String q, String hero, String rarity, int page,
            int size, UUID seasonId, UUID patchVariantId, boolean includeUnscoped) {
        validate(locale, q, hero, rarity);
        var at = clock.instant();
        var moment = moments.resolve(region, at, seasonId, patchVariantId, includeUnscoped);
        var selected = selectCurrent(repository.candidates(moment.context().rulesetId(), at), moment);
        if (selected.isEmpty()) {
            return new PublicSkinCatalogView(new PageSlice<>(List.of(), page, size, 0), List.of(), List.of(),
                    List.of());
        }

        var catalog = localize(selected, locale);
        var heroes = catalog.stream().map(row -> new Filter(row.hero().getHeroCode(), row.heroName())).distinct()
                .sorted(Comparator.comparing(Filter::code)).toList();
        var rarities = catalog.stream().filter(row -> row.skin().getRarityCode() != null)
                .map(row -> new Filter(row.skin().getRarityCode(), row.badge() == null
                        ? row.skin().getRarityCode()
                        : row.badge().getName()))
                .distinct().sorted(Comparator.comparing(Filter::code)).toList();
        var groups = groups(catalog, locale);
        String[] search = normalized(q).split("\\s+");
        // A hero that holds forms covers its shared skins and the skins of every form (ADR-024).
        var heroCodes = hero == null ? null : forms.codesFor(hero);
        var matching = catalog.stream()
                .filter(row -> heroCodes == null || heroCodes.contains(row.hero().getHeroCode()))
                .filter(row -> rarity == null || rarity.equals(row.skin().getRarityCode()))
                .filter(row -> matches(row, search))
                .sorted(Comparator.comparing((Localized row) -> row.hero().getHeroCode())
                        .thenComparingInt(row -> row.skin().getDisplayOrder())
                        .thenComparing(row -> row.skin().getSkinKey()))
                .toList();

        // Paged in memory: each hero's skins come from the revision the read moment chooses and the search reads
        // localized names, so the page is cut after both; only the page is hydrated.
        var slice = PageSlice.of(matching, page, size).items();
        var items = hydrate(slice, region);
        return new PublicSkinCatalogView(new PageSlice<>(items, page, size, matching.size()), heroes, rarities,
                groups);
    }

    /**
     * Every skin of the library in the market today, slim, by hero, for the site search (03, hero search index): its
     * name, its badge and one picture. The heroes and their skins are those {@link #read} lists.
     */
    public SearchSkins searchIndex(String region, String locale) {
        HeroValidation.locale(locale);
        var at = clock.instant();
        var moment = moments.resolve(region, at, null, null, false);
        var selected = selectCurrent(repository.candidates(moment.context().rulesetId(), at), moment);
        var catalog = localize(selected, locale);
        if (catalog.isEmpty()) {
            return new SearchSkins(Map.of(), List.of());
        }

        Set<UUID> assetIds = new HashSet<>();
        for (var row : catalog) {
            add(assetIds, row.skin().getPortraitId(), row.skin().getHeadId(), row.skin().getArtId());
        }
        var assets = media.findAll(assetIds);
        Map<UUID, List<HeroSearchIndexView.Skin>> byHero = new LinkedHashMap<>();
        catalog.stream()
                .sorted(Comparator.comparing((Localized row) -> row.hero().getHeroCode())
                        .thenComparingInt(row -> row.skin().getDisplayOrder())
                        .thenComparing(row -> row.skin().getSkinKey()))
                .forEach(row -> byHero.computeIfAbsent(row.hero().getHeroId(), hero -> new ArrayList<>())
                        .add(searchSkin(row, assets)));
        return new SearchSkins(byHero, groups(catalog, locale));
    }

    /**
     * The skins of the library by hero id, in the library's order, and the groups their badges are filed under.
     *
     * @param byHero the skins of each hero that has any
     * @param groups the badge groups in use
     */
    public record SearchSkins(
            Map<UUID, List<HeroSearchIndexView.Skin>> byHero,
            List<Group> groups
    ) {
    }

    private static HeroSearchIndexView.Skin searchSkin(Localized row, Map<UUID, MediaAssetReference> assets) {
        var skin = row.skin();
        var picture = Stream.of(skin.getPortraitId(), skin.getHeadId(), skin.getArtId())
                .map(id -> usable(assets, id)).filter(Objects::nonNull).findFirst()
                .map(asset -> new HeroSearchIndexView.Picture(asset.currentVersion().url(),
                        asset.currentVersion().focalPoint()))
                .orElse(null);

        return new HeroSearchIndexView.Skin(skin.getSkinKey(), row.skinName(), skin.getRarityCode(),
                row.badge() == null ? null : row.badge().getGroupCode(), picture);
    }

    /** Each hero's skins come from the revision the hero catalog shows at the same moment (ADR-016). */
    private List<Candidate> selectCurrent(List<Candidate> candidates, HeroReadMoments.Moment moment) {
        var byHero = candidates.stream().collect(Collectors.groupingBy(Candidate::getHeroId));
        List<Candidate> selected = new ArrayList<>();
        byHero.forEach((heroId, revisions) -> moment
                .choose(heroId, revisions, Candidate::getVariantId, Candidate::getPublicationSequence)
                .ifPresent(choice -> selected.add(choice.revision())));
        return selected.stream().sorted(Comparator.comparing(Candidate::getHeroCode)).toList();
    }

    private List<Localized> localize(List<Candidate> heroes, String locale) {
        var profileIds = heroes.stream().map(Candidate::getProfileId).filter(Objects::nonNull).distinct().toList();
        var skinsIds = heroes.stream().map(Candidate::getSkinsId).filter(Objects::nonNull).distinct().toList();
        var profiles = profileIds.isEmpty()
                ? Map.<UUID, List<ProfileText>>of()
                : repository.profileTexts(profileIds).stream()
                        .collect(Collectors.groupingBy(ProfileText::getProfileId));
        if (skinsIds.isEmpty()) {
            return List.of();
        }
        var skins = repository.skins(skinsIds);
        var texts = repository.skinTexts(skinsIds).stream()
                .collect(Collectors.groupingBy(text -> new SkinKey(text.getSkinsId(), text.getSkinKey())));
        var codes = skins.stream().map(Skin::getRarityCode).filter(Objects::nonNull).distinct().toList();
        var badgeTexts = codes.isEmpty()
                ? Map.<String, List<BadgeText>>of()
                : repository.badgeTexts(codes).stream().collect(Collectors.groupingBy(BadgeText::getCode));
        var byRevision = skins.stream().collect(Collectors.groupingBy(Skin::getSkinsId));

        List<Localized> result = new ArrayList<>();
        for (var hero : heroes) {
            var profile = translation(hero.getProfileId() == null
                    ? List.of()
                    : profiles.getOrDefault(hero.getProfileId(), List.of()), locale,
                    ProfileText::getLocale);
            String heroName = profile == null ? hero.getHeroCode() : profile.getName();
            for (var skin : byRevision.getOrDefault(hero.getSkinsId(), List.of())) {
                if (isBaseAppearance(hero.getHeroCode(), skin.getSkinKey())) {
                    continue;
                }

                var text = translation(texts.getOrDefault(new SkinKey(skin.getSkinsId(), skin.getSkinKey()), List.of()),
                        locale, SkinText::getLocale);
                var badge = translation(skin.getRarityCode() == null
                        ? List.of()
                        : badgeTexts.getOrDefault(skin.getRarityCode(), List.of()), locale,
                        BadgeText::getLocale);
                result.add(new Localized(hero, heroName, skin, text == null ? skin.getSkinKey() : text.getName(),
                        text == null ? null : text.getTranslatedFrom(), text == null ? null : text.getLocale(), badge));
            }
        }
        return result;
    }

    /** The groups the catalog's badges are filed under, named in the reader's language as badges are. */
    private List<Group> groups(List<Localized> catalog, String locale) {
        var codes = catalog.stream().map(Localized::badge).filter(Objects::nonNull).map(BadgeText::getGroupCode)
                .filter(Objects::nonNull).distinct().toList();
        if (codes.isEmpty()) {
            return List.of();
        }

        var texts = repository.groupTexts(codes).stream().collect(Collectors.groupingBy(GroupText::getCode));
        return texts.values().stream().map(rows -> {
            var named = rows.stream().filter(row -> row.getLocale() != null).toList();
            var text = translation(named, locale, GroupText::getLocale);
            var first = rows.getFirst();
            return new Group(first.getCode(), first.getKind(), text == null ? first.getCode() : text.getName());
        }).sorted(Comparator.comparing(Group::code)).toList();
    }

    /** The hero's own first look, imported as a skin; no reader looks for it among the skins. */
    static boolean isBaseAppearance(String heroCode, String skinKey) {
        return skinKey.equals(heroCode + "-mac-dinh-1") || skinKey.equals(heroCode + "-heroskin-1")
                || skinKey.equals(heroCode + "-default-1") || skinKey.equals("default");
    }

    private List<Entry> hydrate(List<Localized> rows, String region) {
        if (rows.isEmpty()) {
            return List.of();
        }
        var bindingIds = rows.stream().map(row -> row.hero().getBindingsId()).filter(Objects::nonNull).distinct()
                .toList();
        Map<UUID, UUID> heads = new HashMap<>();
        if (!bindingIds.isEmpty()) {
            repository.heads(bindingIds).forEach(head -> heads.put(head.getBindingsId(), head.getAssetId()));
        }
        Set<UUID> assetIds = new HashSet<>(heads.values());
        for (var row : rows) {
            add(assetIds, row.skin().getPortraitId(), row.skin().getHeadId(), row.skin().getArtId());
            if (row.badge() != null) {
                add(assetIds, row.badge().getIconId());
            }
        }

        var assets = media.findAll(assetIds);
        // The shop is read for today whatever moment the catalog shows, as on the hero page.
        var heroIds = rows.stream().map(row -> row.hero().getHeroId()).distinct().toList();
        var acquisitions = shop.publishedSkins(heroIds, region);
        // A release follows the game's calendar, so every moment of the catalog shows the same one.
        var released = releases.publishedSkins(heroIds, region);
        var inMarkets = markets.today(heroIds);
        return rows.stream().map(row -> new Entry(row.hero().getHeroId(), row.hero().getHeroCode(), row.heroName(),
                usable(assets, heads.get(row.hero().getBindingsId())), row.skin().getSkinKey(), row.skinName(),
                row.translatedFrom(), row.actualLocale(), row.skin().getRarityCode(), badge(row.badge(), assets),
                usable(assets, row.skin().getPortraitId()), usable(assets, row.skin().getHeadId()),
                usable(assets, row.skin().getArtId()), row.hero().getVariantId() == null,
                acquisition(acquisitions.getOrDefault(row.hero().getHeroId(), Map.of())
                        .get(row.skin().getSkinKey())),
                released.getOrDefault(row.hero().getHeroId(), Map.of()).get(row.skin().getSkinKey()),
                inMarkets.getOrDefault(row.hero().getHeroId(), Map.of()).get(row.skin().getSkinKey())))
                .toList();
    }

    private static @Nullable Acquisition acquisition(HeroShopView.@Nullable SkinAcquisition step) {
        return step == null || step.method() == SkinAcquisitionMethod.UNKNOWN
                ? null
                : new Acquisition(step.method(), step.voucherPrice());
    }

    private static Badge badge(BadgeText text, Map<UUID, MediaAssetReference> assets) {
        return text == null
                ? null
                : new Badge(text.getCode(), text.getName(), text.getLocale(),
                        usable(assets, text.getIconId()), text.getGroupCode());
    }

    private static MediaAssetReference usable(Map<UUID, MediaAssetReference> assets, UUID id) {
        var asset = id == null ? null : assets.get(id);
        return asset != null && asset.usable() ? asset : null;
    }

    private static void add(Set<UUID> assets, UUID... ids) {
        for (var id : ids) {
            if (id != null) {
                assets.add(id);
            }
        }
    }

    private static <T> @Nullable T translation(List<T> values, String locale, Function<T, String> language) {
        return CatalogLocales.pick(values, locale, language);
    }

    private static String normalized(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT).trim();
    }

    private static boolean matches(Localized row, String[] terms) {
        String text = normalized(row.skinName() + " " + row.heroName() + " " + row.hero().getHeroCode() + " "
                + row.skin().getSkinKey());
        return Arrays.stream(terms).allMatch(text::contains);
    }

    private static void validate(String locale, String q, String hero, String rarity) {
        HeroValidation.locale(locale);
        if (q.length() > 120) {
            throw HeroValidation.badQuery("Search text must be at most 120 characters.");
        }
        if ((hero != null && (hero.isBlank() || hero.length() > 200))
                || (rarity != null && (rarity.isBlank() || rarity.length() > 64))) {
            throw HeroValidation.badQuery("Hero and rarity filters must be nonblank valid codes.");
        }
    }

    private record SkinKey(
            UUID skinsId,
            String skinKey
    ) {
    }

    private record Localized(
            Candidate hero,
            String heroName,
            Skin skin,
            String skinName,
            @Nullable String translatedFrom,
            String actualLocale,
            BadgeText badge
    ) {
    }
}
