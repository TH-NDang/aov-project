package com.wikiaov.hero.internal.skins.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.anySet;
import static org.mockito.Mockito.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
import com.wikiaov.hero.internal.application.response.HeroShopView;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView;
import com.wikiaov.hero.internal.badges.domain.SkinBadgeGroupKind;
import com.wikiaov.hero.internal.catalog.application.HeroReadMoments;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.hero.internal.shop.application.HeroShop;
import com.wikiaov.hero.internal.shop.application.SkinMarkets;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.BadgeText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Candidate;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.GroupText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Head;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.ProfileText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Skin;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.SkinText;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.PlatformErrorCode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PublicSkinCatalogTest {
    private final PublicSkinCatalogRepository repository = mock(PublicSkinCatalogRepository.class);
    private final GameplayContexts contexts = mock(GameplayContexts.class);
    private final MediaAssets media = mock(MediaAssets.class);
    private final Instant now = Instant.parse("2026-10-25T00:00:00Z");
    private final GameplayContext context = new GameplayContext(UUID.randomUUID(), "VN", UUID.randomUUID(),
            "aov-standard", UUID.randomUUID(), "2026-10-15", UUID.randomUUID(), 2, now);
    private final HeroForms forms = mock(HeroForms.class);
    private final HeroPatchHistory history = mock(HeroPatchHistory.class);
    private final HeroShop shop = mock(HeroShop.class);
    private final HeroReleases releases = mock(HeroReleases.class);
    private final SkinMarkets markets = mock(SkinMarkets.class);
    private final PublicSkinCatalog catalog = new PublicSkinCatalog(repository, media, Clock.fixed(now, ZoneOffset.UTC),
            forms, new HeroReadMoments(contexts, history), shop, releases, markets);

    @BeforeEach
    void resolveContext() {
        when(contexts.resolve("VN", now)).thenReturn(context);
        when(forms.codesFor(anyString())).thenAnswer(call -> Set.of((String) call.getArgument(0)));
    }

    @Test
    void selectsCurrentSnapshotAndHydratesOnlyTheRequestedPageIncludingLocalizedBadge() {
        UUID old = UUID.randomUUID();
        UUID current = UUID.randomUUID();
        UUID future = UUID.randomUUID();
        var baseline = candidate("airi", old, null, 1);
        var latest = candidate(baseline.getHeroId(), "airi", current, context.patchVariantId(), 2);
        var notEffective = candidate(baseline.getHeroId(), "airi", future, UUID.randomUUID(), 3);
        when(contexts.rulesetVariants(context.rulesetId())).thenReturn(List.of(variant(context.patchVariantId(), 2),
                variant(notEffective.getVariantId(), 3)));
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(baseline, latest, notEffective));
        when(repository.profileTexts(List.of(latest.getProfileId())))
                .thenReturn(List.of(profile(latest.getProfileId(), "vi-VN", "Airi")));
        var first = skin(current, "airi-first-1", 1, "ss-vn-1");
        var second = skin(current, "airi-second-1", 2, "ss-vn-1");
        when(repository.skins(List.of(current))).thenReturn(List.of(first, second));
        when(repository.skinTexts(List.of(current)))
                .thenReturn(List.of(text(current, first.getSkinKey(), "vi-VN", "Một"),
                        text(current, second.getSkinKey(), "vi-VN", "Hai")));
        var vietnamese = badge("ss-vn-1", "vi-VN", "Bậc SS");
        var english = badge("ss-vn-1", "en-US", "SS tier");
        when(repository.badgeTexts(List.of("ss-vn-1"))).thenReturn(List.of(vietnamese, english));
        UUID heroHead = UUID.randomUUID();
        when(repository.heads(List.of(latest.getBindingsId())))
                .thenReturn(List.of(head(latest.getBindingsId(), heroHead)));
        var ids = Set.of(second.getPortraitId(), second.getHeadId(), second.getArtId(), english.getIconId(), heroHead);
        when(media.findAll(ids)).thenReturn(Map.of(second.getPortraitId(), asset(second.getPortraitId()),
                second.getHeadId(), new MediaAssetReference(second.getHeadId(), MediaSemanticType.HERO_SKIN_ART,
                        MediaAssetState.BLOCKED, asset(second.getHeadId()).currentVersion()),
                english.getIconId(), asset(english.getIconId()), heroHead, asset(heroHead)));

        var result = catalog.read("VN", "en-US", "", null, null, 1, 1);

        assertThat(result.page().totalElements()).isEqualTo(2);
        assertThat(result.page().items()).singleElement().satisfies(entry -> {
            assertThat(entry.skinKey()).isEqualTo(second.getSkinKey());
            assertThat(entry.name()).isEqualTo("Hai");
            assertThat(entry.actualLocale()).isEqualTo("vi-VN");
            assertThat(entry.portrait().assetId()).isEqualTo(second.getPortraitId());
            assertThat(entry.head()).isNull();
            assertThat(entry.badge().name()).isEqualTo("SS tier");
            assertThat(entry.badge().actualLocale()).isEqualTo("en-US");
            assertThat(entry.badge().icon().assetId()).isEqualTo(english.getIconId());
        });
        verify(repository).skins(List.of(current));
        verify(media).findAll(ids);
        verifyNoMoreInteractions(media);
    }

    @Test
    void namesTheGroupsOfTheBadgesInUseAndTellsHowEachSkinIsObtainedToday() {
        var hero = candidate("airi", UUID.randomUUID(), null, 1);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        UUID skinsId = hero.getSkinsId();
        var reward = skin(skinsId, "airi-quang-vinh-1", 1, "s17-thuong-hang-vn-1");
        var shopSkin = skin(skinsId, "airi-ninja-1", 2, "a-vn-2");
        var unknown = skin(skinsId, "airi-moi-1", 3, null);
        when(repository.skins(List.of(skinsId))).thenReturn(List.of(reward, shopSkin, unknown));
        when(repository.badgeTexts(List.of("s17-thuong-hang-vn-1", "a-vn-2"))).thenReturn(List.of(
                badge("s17-thuong-hang-vn-1", "theme-thuong-hang", "vi-VN", "S17 Thưởng hạng"),
                badge("a-vn-2", "rank-a", "vi-VN", "Bậc A")));
        when(repository.groupTexts(List.of("theme-thuong-hang", "rank-a"))).thenReturn(List.of(
                new GroupValue("theme-thuong-hang", SkinBadgeGroupKind.THEME, "vi-VN", "Thưởng hạng"),
                new GroupValue("theme-thuong-hang", SkinBadgeGroupKind.THEME, "en-US", "Rank Rewards"),
                new GroupValue("rank-a", SkinBadgeGroupKind.RANK, null, null)));
        when(shop.publishedSkins(List.of(hero.getHeroId()), "VN")).thenReturn(Map.of(hero.getHeroId(), Map.of(
                shopSkin.getSkinKey(), step(shopSkin.getSkinKey(), SkinAcquisitionMethod.VOUCHER, 39),
                unknown.getSkinKey(), step(unknown.getSkinKey(), SkinAcquisitionMethod.UNKNOWN, null))));
        when(media.findAll(anySet())).thenReturn(Map.of());

        var result = catalog.read("VN", "en-US", "", null, null, 0, 24);

        assertThat(result.groups()).extracting(group -> group.code() + "|" + group.kind() + "|" + group.name())
                .containsExactly("rank-a|RANK|rank-a", "theme-thuong-hang|THEME|Rank Rewards");
        assertThat(result.page().items()).extracting(entry -> entry.badge() == null ? null : entry.badge().group())
                .containsExactly("theme-thuong-hang", "rank-a", null);
        assertThat(result.page().items().get(0).acquisition()).isNull();
        assertThat(result.page().items().get(1).acquisition().method()).isEqualTo(SkinAcquisitionMethod.VOUCHER);
        assertThat(result.page().items().get(1).acquisition().voucherPrice()).isEqualTo(39);
        assertThat(result.page().items().get(2).acquisition()).isNull();
    }

    @Test
    void tellsWhenEachSkinCameOutInTheMarketRead() {
        var hero = candidate("airi", UUID.randomUUID(), null, 1);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        UUID skinsId = hero.getSkinsId();
        var dated = skin(skinsId, "airi-moi-1", 1, null);
        var undated = skin(skinsId, "airi-cu-1", 2, null);
        when(repository.skins(List.of(skinsId))).thenReturn(List.of(dated, undated));
        var release = new HeroReleaseView.Public(LocalDate.parse("2026-11-01"), HeroHistoryDatePrecision.MONTH,
                "https://www.youtube.com/watch?v=e5jwgbTtEXw");
        when(releases.publishedSkins(List.of(hero.getHeroId()), "VN"))
                .thenReturn(Map.of(hero.getHeroId(), Map.of(dated.getSkinKey(), release)));
        when(media.findAll(anySet())).thenReturn(Map.of());

        var result = catalog.read("VN", "vi-VN", "", null, null, 0, 24);

        assertThat(result.page().items()).extracting(entry -> entry.release()).containsExactly(release, null);
    }

    @Test
    void searchesWithoutAccentsKeepsFacetsAndExcludesStoredDefaultSkins() {
        var hero = candidate("diao-chan", UUID.randomUUID(), null, 1);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        when(repository.profileTexts(List.of(hero.getProfileId())))
                .thenReturn(List.of(profile(hero.getProfileId(), "vi-VN", "Điêu Thuyền")));
        var normal = skin(hero.getSkinsId(), "default", 0, null);
        var special = skin(hero.getSkinsId(), "diao-chan-nu-vuong-1", 1, "a-vn-1");
        when(repository.skins(List.of(hero.getSkinsId()))).thenReturn(List.of(normal, special));
        when(repository.skinTexts(List.of(hero.getSkinsId())))
                .thenReturn(List.of(text(hero.getSkinsId(), "default", "vi-VN", "Mặc định"),
                        text(hero.getSkinsId(), special.getSkinKey(), "vi-VN", "Nữ vương")));
        when(repository.badgeTexts(List.of("a-vn-1"))).thenReturn(List.of());
        when(media.findAll(anySet())).thenReturn(Map.of());

        var searched = catalog.read("VN", "en-US", "dieu thuyen nu vuong", null, null, 0, 24);
        assertThat(searched.page().items()).singleElement()
                .satisfies(entry -> assertThat(entry.name()).isEqualTo("Nữ vương"));
        var title = catalog.read("VN", "en-US", "nu vuong", "diao-chan", "a-vn-1", 0, 24);
        assertThat(title.page().items()).singleElement().satisfies(entry -> {
            assertThat(entry.name()).isEqualTo("Nữ vương");
            assertThat(entry.portrait()).isNull();
            assertThat(entry.badge()).isNull();
        });
        assertThat(title.heroes()).singleElement()
                .satisfies(filter -> assertThat(filter.name()).isEqualTo("Điêu Thuyền"));
        assertThat(title.rarities()).singleElement().satisfies(filter -> assertThat(filter.code()).isEqualTo("a-vn-1"));
        assertThat(catalog.read("VN", "vi-VN", "", null, null, 0, 24).page().items())
                .extracting(entry -> entry.skinKey()).containsExactly(special.getSkinKey());
    }

    @Test
    void excludesCanonicalAndLegacyDefaultsBeforePaginationRegardlessOfLocale() {
        var hero = candidate("airi", UUID.randomUUID(), null, 1);
        UUID skinsId = hero.getSkinsId();
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        when(repository.skins(List.of(skinsId))).thenReturn(List.of(
                skin(skinsId, "default", 0, null),
                skin(skinsId, "airi-mac-dinh-1", 1, null),
                skin(skinsId, "airi-heroskin-1", 2, null),
                skin(skinsId, "airi-default-1", 3, null),
                skin(skinsId, "airi-default-special-1", 4, null),
                skin(skinsId, "airi-unbadged-1", 5, null)));
        when(repository.skinTexts(List.of(skinsId)))
                .thenReturn(List.of(text(skinsId, "airi-unbadged-1", "en-US", "Unbadged costume")));
        when(media.findAll(anySet())).thenReturn(Map.of());

        var first = catalog.read("VN", "en-US", "", null, null, 0, 1);
        var second = catalog.read("VN", "en-US", "", null, null, 1, 1);

        assertThat(first.page().totalElements()).isEqualTo(2);
        assertThat(first.page().items()).extracting(entry -> entry.skinKey())
                .containsExactly("airi-default-special-1");
        assertThat(second.page().totalElements()).isEqualTo(2);
        assertThat(second.page().items()).singleElement().satisfies(entry -> {
            assertThat(entry.skinKey()).isEqualTo("airi-unbadged-1");
            assertThat(entry.name()).isEqualTo("Unbadged costume");
            assertThat(entry.rarityCode()).isNull();
        });
        assertThat(second.rarities()).isEmpty();
    }

    @Test
    void omitsHeroesWithOnlyDefaultSkinsFromFacetsAndDoesNotLoadTheirMedia() {
        var hero = candidate("flowborn-ad", UUID.randomUUID(), null, 1);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        when(repository.skins(List.of(hero.getSkinsId())))
                .thenReturn(List.of(skin(hero.getSkinsId(), "flowborn-ad-mac-dinh-1", 0, null)));

        var result = catalog.read("VN", "vi-VN", "", null, null, 0, 24);

        assertThat(result.page().items()).isEmpty();
        assertThat(result.page().totalElements()).isZero();
        assertThat(result.heroes()).isEmpty();
        assertThat(result.rarities()).isEmpty();
        verifyNoInteractions(media);
    }

    @Test
    void historicalSeasonExcludesUnknownPatchSkinObservationsUntilOptedIn() {
        var hero = candidate("airi", UUID.randomUUID(), null, 1);
        var season = UUID.randomUUID();
        when(contexts.resolveCatalog("VN", now, season, null)).thenReturn(context);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        when(repository.skins(List.of(hero.getSkinsId())))
                .thenReturn(List.of(skin(hero.getSkinsId(), "airi-special-1", 1, null)));
        when(repository.skinTexts(List.of(hero.getSkinsId())))
                .thenReturn(List.of(text(hero.getSkinsId(), "airi-special-1", "vi-VN", "Special")));
        when(media.findAll(anySet())).thenReturn(Map.of());

        assertThat(catalog.read("VN", "vi-VN", "", null, null, 0, 24, season, null, false).page().items()).isEmpty();
        assertThat(catalog.read("VN", "vi-VN", "", null, null, 0, 24, season, null, true).page().items())
                .singleElement().satisfies(entry -> assertThat(entry.unscopedBaseline()).isTrue());
        verify(contexts, times(2)).resolveCatalog("VN", now, season, null);
    }

    @Test
    void historicalPatchReadsAHeroOnlyObservedLaterFromThatObservation() {
        UUID earlier = UUID.randomUUID();
        UUID later = UUID.randomUUID();
        var season = UUID.randomUUID();
        var selected = new GameplayContext(context.regionId(), "VN", context.rulesetId(), "aov-standard",
                UUID.randomUUID(), "2026-09-29", earlier, 1, now);
        var observed = candidate("airi", UUID.randomUUID(), later, 4);
        when(contexts.resolveCatalog("VN", now, season, earlier)).thenReturn(selected);
        when(contexts.rulesetVariants(context.rulesetId()))
                .thenReturn(List.of(variant(earlier, 1), variant(context.patchVariantId(), 2), variant(later, 3)));
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(observed));
        when(repository.skins(List.of(observed.getSkinsId())))
                .thenReturn(List.of(skin(observed.getSkinsId(), "airi-special-1", 1, null)));
        when(repository.skinTexts(List.of(observed.getSkinsId())))
                .thenReturn(List.of(text(observed.getSkinsId(), "airi-special-1", "vi-VN", "Special")));
        when(media.findAll(anySet())).thenReturn(Map.of());

        // The market has only reached ordinal 2, so the observation at ordinal 3 is not read yet.
        assertThat(catalog.read("VN", "vi-VN", "", null, null, 0, 24, season, earlier, false).page().items()).isEmpty();

        when(contexts.resolve("VN", now)).thenReturn(new GameplayContext(context.regionId(), "VN",
                context.rulesetId(), "aov-standard", UUID.randomUUID(), "2026-10-30", later, 3, now));
        assertThat(catalog.read("VN", "vi-VN", "", null, null, 0, 24, season, earlier, false).page().items())
                .singleElement().satisfies(entry -> assertThat(entry.skinKey()).isEqualTo("airi-special-1"));
    }

    @Test
    void validatesSearchAndFiltersBeforeReadingPersistenceOrMedia() {
        assertThatThrownBy(() -> catalog.read("VN", "vi-VN", "x".repeat(121), null, null, 0, 24))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(PlatformErrorCode.INVALID_QUERY_PARAMETER));
        assertThatThrownBy(() -> catalog.read("VN", "vi-VN", "", " ", null, 0, 24)).isInstanceOf(ApiException.class);

        verifyNoInteractions(repository, media, contexts);
    }

    @Test
    void returnsAnEmptyPageWithoutHydrationWhenTheContextHasNoPublishedHero() {
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of());

        var result = catalog.read("VN", "vi-VN", "", null, null, Integer.MAX_VALUE, 60);

        assertThat(result.page().items()).isEmpty();
        assertThat(result.page().totalElements()).isZero();
        assertThat(result.heroes()).isEmpty();
        verifyNoInteractions(media);
        verify(repository).candidates(context.rulesetId(), now);
        verifyNoMoreInteractions(repository);
    }

    @Test
    void tellsWhichNameTheWikiTranslatedItselfAndFromWhat() {
        var hero = candidate("sinestrea", UUID.randomUUID(), null, 1);
        UUID skinsId = hero.getSkinsId();
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        when(repository.skins(List.of(skinsId))).thenReturn(List.of(
                skin(skinsId, "sinestrea-hand-of-shadow-1", 1, null), skin(skinsId, "sinestrea-ninja-1", 2, null)));
        when(repository.skinTexts(List.of(skinsId))).thenReturn(List.of(
                new TextValue(skinsId, "sinestrea-hand-of-shadow-1", "vi-VN", "Bàn tay bóng tối", "陰影之手"),
                text(skinsId, "sinestrea-ninja-1", "vi-VN", "Ninja")));
        when(media.findAll(anySet())).thenReturn(Map.of());

        var result = catalog.read("VN", "vi-VN", "", null, null, 0, 24);

        assertThat(result.page().items()).extracting(PublicSkinCatalogView.Entry::translatedFrom)
                .containsExactly("陰影之手", null);
    }

    @Test
    void searchIndexListsEverySkinSlimByHeroWithItsFirstUsablePicture() {
        var hero = candidate("airi", UUID.randomUUID(), null, 1);
        when(repository.candidates(context.rulesetId(), now)).thenReturn(List.of(hero));
        UUID skinsId = hero.getSkinsId();
        var later = skin(skinsId, "airi-ninja-1", 2, "a-vn-2");
        var first = skin(skinsId, "airi-quang-vinh-1", 1, "s17-thuong-hang-vn-1");
        var base = skin(skinsId, "airi-mac-dinh-1", 0, null);
        when(repository.skins(List.of(skinsId))).thenReturn(List.of(later, first, base));
        when(repository.skinTexts(List.of(skinsId))).thenReturn(List.of(
                text(skinsId, later.getSkinKey(), "vi-VN", "Ninja"),
                text(skinsId, first.getSkinKey(), "vi-VN", "Quang Vinh")));
        when(repository.badgeTexts(List.of("a-vn-2", "s17-thuong-hang-vn-1"))).thenReturn(List.of(
                badge("a-vn-2", "rank-a", "vi-VN", "Bậc A"),
                badge("s17-thuong-hang-vn-1", "theme-thuong-hang", "vi-VN", "S17 Thưởng hạng")));
        when(repository.groupTexts(List.of("rank-a", "theme-thuong-hang"))).thenReturn(List.of(
                new GroupValue("rank-a", SkinBadgeGroupKind.RANK, null, null),
                new GroupValue("theme-thuong-hang", SkinBadgeGroupKind.THEME, "vi-VN", "Thưởng hạng")));
        var focused = new MediaAssetReference(first.getHeadId(), MediaSemanticType.HERO_SKIN_ART,
                MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/webp", 278,
                        436, "https://img.athahub.com/assets/head.webp", List.of(),
                        new MediaAssetReference.FocalPoint(0.5, 0.3)));
        when(media.findAll(Set.of(later.getPortraitId(), later.getHeadId(), later.getArtId(), first.getPortraitId(),
                first.getHeadId(), first.getArtId()))).thenReturn(Map.of(later.getPortraitId(),
                        asset(later.getPortraitId()), later.getArtId(), asset(later.getArtId()), first.getHeadId(),
                        focused));

        var result = catalog.searchIndex("VN", "vi-VN");

        assertThat(result.byHero()).containsOnlyKeys(hero.getHeroId());
        assertThat(result.byHero().get(hero.getHeroId())).containsExactly(
                new HeroSearchIndexView.Skin("airi-quang-vinh-1", "Quang Vinh", "s17-thuong-hang-vn-1",
                        "theme-thuong-hang", new HeroSearchIndexView.Picture("https://img.athahub.com/assets/head.webp",
                                new MediaAssetReference.FocalPoint(0.5, 0.3))),
                new HeroSearchIndexView.Skin("airi-ninja-1", "Ninja", "a-vn-2", "rank-a",
                        new HeroSearchIndexView.Picture(asset(later.getPortraitId()).currentVersion().url(), null)));
        assertThat(result.groups()).extracting(PublicSkinCatalogView.Group::code)
                .containsExactly("rank-a", "theme-thuong-hang");
        verifyNoInteractions(shop, releases, markets);
    }

    private Candidate candidate(String code, UUID skinsId, UUID variantId, long sequence) {
        return candidate(UUID.randomUUID(), code, skinsId, variantId, sequence);
    }

    private Candidate candidate(UUID heroId, String code, UUID skinsId, UUID variantId, long sequence) {
        return new CandidateValue(heroId, code, UUID.randomUUID(), skinsId, UUID.randomUUID(), variantId, sequence);
    }

    private PatchVariantReference variant(UUID id, long ordinal) {
        return new PatchVariantReference(id, context.patchId(), context.rulesetId(), null, ordinal, true);
    }

    private ProfileText profile(UUID id, String locale, String name) {
        return new ProfileValue(id, locale, name);
    }

    private Skin skin(UUID id, String key, int order, String rarity) {
        return new SkinValue(id, key, order, rarity, UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID());
    }

    private SkinText text(UUID id, String key, String locale, String name) {
        return new TextValue(id, key, locale, name, null);
    }

    private BadgeText badge(String code, String locale, String name) {
        return badge(code, null, locale, name);
    }

    private BadgeText badge(String code, String group, String locale, String name) {
        return new BadgeValue(code, group, locale, name, UUID.randomUUID());
    }

    private static HeroShopView.SkinAcquisition step(String skinKey, SkinAcquisitionMethod method, Integer price) {
        return new HeroShopView.SkinAcquisition(skinKey, method, price, null, null, null, null, null);
    }

    private Head head(UUID bindingsId, UUID id) {
        return new HeadValue(bindingsId, id);
    }

    private MediaAssetReference asset(UUID id) {
        return new MediaAssetReference(id, MediaSemanticType.HERO_SKIN_ART, MediaAssetState.ACTIVE,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/webp", 278, 436,
                        "https://img.athahub.com/assets/" + id + ".webp"));
    }

    private record CandidateValue(
            UUID getHeroId,
            String getHeroCode,
            UUID getProfileId,
            UUID getSkinsId,
            UUID getBindingsId,
            UUID getVariantId,
            Long getPublicationSequence
    ) implements Candidate {
    }

    private record ProfileValue(
            UUID getProfileId,
            String getLocale,
            String getName
    ) implements ProfileText {
    }

    private record SkinValue(
            UUID getSkinsId,
            String getSkinKey,
            int getDisplayOrder,
            String getRarityCode,
            UUID getPortraitId,
            UUID getHeadId,
            UUID getArtId
    ) implements Skin {
    }

    private record TextValue(
            UUID getSkinsId,
            String getSkinKey,
            String getLocale,
            String getName,
            String getTranslatedFrom
    ) implements SkinText {
    }

    private record BadgeValue(
            String getCode,
            String getGroupCode,
            String getLocale,
            String getName,
            UUID getIconId
    ) implements BadgeText {
    }

    private record GroupValue(
            String getCode,
            SkinBadgeGroupKind getKind,
            String getLocale,
            String getName
    ) implements GroupText {
    }

    private record HeadValue(
            UUID getBindingsId,
            UUID getAssetId
    ) implements Head {
    }
}
