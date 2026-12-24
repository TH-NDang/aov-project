package com.wikiaov.hero.internal.shop.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroShopCommands.SavePrice;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.shop.domain.HeroAvailability;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.shop.persistence.HeroShopPriceRepository;
import com.wikiaov.hero.internal.shop.persistence.SkinAcquisitionRepository;
import com.wikiaov.hero.internal.shop.persistence.entity.HeroShopPriceRow;
import com.wikiaov.hero.internal.shop.persistence.entity.SkinAcquisitionRow;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroShopTest {
    private static final UUID HERO = UUID.randomUUID();
    private static final LocalDate DAY = LocalDate.parse("2026-11-17");
    private static final Actor EDITOR = new Actor("issuer", "editor", ActorType.HUMAN, null, Set.of("hero:write"));

    private final HeroShopPriceRepository prices = mock(HeroShopPriceRepository.class);
    private final SkinAcquisitionRepository acquisitions = mock(SkinAcquisitionRepository.class);
    private final HeroIdentityRepository heroes = mock(HeroIdentityRepository.class);
    private final CurrentActor actors = mock(CurrentActor.class);
    private final List<AuditEntry> audited = new ArrayList<>();
    private final HeroShop shop = new HeroShop(prices, acquisitions,
            mock(SkinIdentityRepository.class), heroes, actors, audited::add,
            Clock.fixed(Instant.parse("2026-11-17T03:00:00Z"), ZoneOffset.UTC));

    HeroShopTest() {
        when(actors.require()).thenReturn(EDITOR);
        when(heroes.lockById(HERO)).thenReturn(Optional.of(new HeroIdentity()));
        when(heroes.existsById(HERO)).thenReturn(true);
        when(prices.findById(any())).thenReturn(Optional.empty());
        when(prices.save(any())).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void theSkinLibraryReadsTodaysReviewedStepOfEachSkin() {
        var later = step("airi-ninja-1", DAY.plusDays(1), SkinAcquisitionMethod.EVENT, null);
        var today = step("airi-ninja-1", DAY, SkinAcquisitionMethod.VOUCHER, 199);
        var earlier = step("airi-ninja-1", DAY.minusDays(9), SkinAcquisitionMethod.NOT_OPEN, null);
        var other = step("airi-kiemono-1", DAY.minusDays(2), SkinAcquisitionMethod.EVENT, null);
        when(acquisitions.findByHeroIdInAndRegionCodeAndNeedsReviewFalseOrderByHeroIdAscSkinKeyAscCapturedOnDesc(
                List.of(HERO), "VN")).thenReturn(List.of(other, later, today, earlier));

        var skins = shop.publishedSkins(List.of(HERO), "VN").get(HERO);

        assertThat(skins).containsOnlyKeys("airi-ninja-1", "airi-kiemono-1");
        assertThat(skins.get("airi-ninja-1").method()).isEqualTo(SkinAcquisitionMethod.VOUCHER);
        assertThat(skins.get("airi-ninja-1").voucherPrice()).isEqualTo(199);
        assertThat(skins.get("airi-kiemono-1").method()).isEqualTo(SkinAcquisitionMethod.EVENT);
    }

    @Test
    void theHeroLibraryReadsTodaysReviewedPriceOfEveryHero() {
        var other = UUID.randomUUID();
        var later = price(HERO, DAY.plusDays(1), 99);
        var today = price(HERO, DAY, 18888);
        var earlier = price(HERO, DAY.minusDays(30), 13888);
        var only = price(other, DAY.minusDays(2), 28888);
        when(prices.findByRegionCodeAndNeedsReviewFalseOrderByHeroIdAscCapturedOnDesc("VN"))
                .thenReturn(List.of(later, today, earlier, only));

        var read = shop.publishedPrices("VN");

        assertThat(read.at()).isEqualTo(DAY);
        assertThat(read.prices()).extracting(entry -> entry.heroId(), entry -> entry.goldPrice())
                .containsExactly(tuple(HERO, 18888),
                        tuple(other, 28888));
    }

    @Test
    void aHeroShowsWhatOtherMarketsAskWithoutLendingTheirPrice() {
        var unreviewed = price(HERO, "ID", DAY, 9999);
        unreviewed.setNeedsReview(true);
        var taiwan = price(HERO, "TW", DAY.minusDays(3), 20888);
        taiwan.setNote("Launch price.");
        taiwan.setSourceUrl("https://moba.garena.tw/news/show/1");
        when(prices.findByHeroIdOrderByRegionCodeAscCapturedOnDesc(HERO)).thenReturn(List.of(unreviewed,
                price(HERO, "TH", DAY.plusDays(1), 1), price(HERO, "TH", DAY.minusDays(1), 18888), taiwan));

        var read = shop.published(HERO, "VN", null);

        assertThat(read.price()).isNull();
        assertThat(read.otherMarkets()).extracting(entry -> entry.region(), entry -> entry.price().goldPrice())
                .containsExactly(tuple("TH", 18888), tuple("TW", 20888));
        assertThat(read.otherMarkets().getLast().price().sourceUrl()).isEqualTo("https://moba.garena.tw/news/show/1");
        assertThat(read.otherMarkets().getLast().price().note()).isNull();
        assertThat(shop.published(HERO, "TW", null).price().goldPrice()).isEqualTo(20888);
    }

    @Test
    void aMarketWithoutTheHeroKeepsNoPrice() {
        var saved = shop.savePrice(HERO, "ID",
                new SavePrice("NOT_RELEASED", 18888, 539, DAY, false, null, "https://example.com/heroes"));

        assertThat(saved.availability()).isEqualTo(HeroAvailability.NOT_RELEASED);
        assertThat(saved.goldPrice()).isNull();
        assertThat(saved.voucherPrice()).isNull();
        assertThat(saved.sourceUrl()).isEqualTo("https://example.com/heroes");
    }

    @Test
    void savingAPriceStepIsAudited() {
        shop.savePrice(HERO, "VN", new SavePrice("ON_SALE", 18888, null, DAY, false, null, null));

        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_SHOP_PRICE_SAVED");
            assertThat(entry.aggregateId()).isEqualTo(HERO);
            assertThat(entry.metadata()).containsEntry("region", "VN").containsEntry("capturedOn", "2026-11-17");
        });
    }

    @Test
    void savingAPriceStepLocksTheHeroBeforeReadingTheStep() {
        shop.savePrice(HERO, "VN", new SavePrice("ON_SALE", 18888, null, DAY, false, null, null));

        var order = inOrder(heroes, prices);
        order.verify(heroes).lockById(HERO);
        order.verify(prices).findById(new HeroShopPriceRow.Key(HERO, "VN", DAY));
    }

    @Test
    void deletingAPriceStepIsAudited() {
        when(prices.existsById(new HeroShopPriceRow.Key(HERO, "VN", DAY))).thenReturn(true);

        shop.deletePrice(HERO, "VN", DAY);

        assertThat(audited).extracting(AuditEntry::action).containsExactly("HERO_SHOP_PRICE_DELETED");
    }

    private static HeroShopPriceRow price(UUID hero, LocalDate on, int gold) {
        return price(hero, "VN", on, gold);
    }

    private static HeroShopPriceRow price(UUID hero, String region, LocalDate on, int gold) {
        var row = new HeroShopPriceRow(hero, region, on);
        row.setAvailability(HeroAvailability.ON_SALE);
        row.setGoldPrice(gold);
        return row;
    }

    private static SkinAcquisitionRow step(String skinKey, LocalDate on, SkinAcquisitionMethod method, Integer price) {
        var row = new SkinAcquisitionRow(HERO, skinKey, "VN", on);
        row.setMethod(method);
        row.setVoucherPrice(price);
        return row;
    }
}
