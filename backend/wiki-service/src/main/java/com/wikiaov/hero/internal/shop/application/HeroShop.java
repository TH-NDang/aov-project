package com.wikiaov.hero.internal.shop.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.application.HeroShopCommands.SavePrice;
import com.wikiaov.hero.internal.application.HeroShopCommands.SaveSkinAcquisition;
import com.wikiaov.hero.internal.application.response.HeroPricesView;
import com.wikiaov.hero.internal.application.response.HeroShopView;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.shop.domain.HeroAvailability;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.hero.internal.shop.persistence.HeroShopPriceRepository;
import com.wikiaov.hero.internal.shop.persistence.SkinAcquisitionRepository;
import com.wikiaov.hero.internal.shop.persistence.entity.HeroShopPriceRow;
import com.wikiaov.hero.internal.shop.persistence.entity.SkinAcquisitionRow;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.EnumNames;
import java.time.Clock;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What a hero costs and how its skins are obtained. It follows the shop, so changes apply at once without a draft, and each
 * date is a step of its own: an older view still shows what held on its day.
 */
@Service
public class HeroShop {
    private static final String AGGREGATE = CatalogAggregates.HERO_SHOP;

    private final HeroShopPriceRepository prices;
    private final SkinAcquisitionRepository acquisitions;
    private final SkinIdentityRepository skins;
    private final HeroIdentityRepository heroes;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public HeroShop(HeroShopPriceRepository prices, SkinAcquisitionRepository acquisitions,
            SkinIdentityRepository skins, HeroIdentityRepository heroes, CurrentActor actors, AuditLog audit,
            Clock clock) {
        this.prices = prices;
        this.acquisitions = acquisitions;
        this.skins = skins;
        this.heroes = heroes;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public HeroShopView admin(UUID heroId, String region) {
        requireHero(heroId);
        requireRegion(region);

        var at = today();
        var rows = prices.findByHeroIdOrderByRegionCodeAscCapturedOnDesc(heroId);
        var priceRows = rows.stream().filter(row -> row.getRegionCode().equals(region)).toList();
        var skinRows = acquisitions.findByHeroIdAndRegionCodeOrderBySkinKeyAscCapturedOnDesc(heroId, region);

        var current = latestPerMarket(rows, at);
        return new HeroShopView(region, at, price(current.get(region), HeroShop::adminPrice),
                latestPerSkin(skinRows, at).stream().map(HeroShop::adminSkin).toList(),
                otherMarkets(current, region, HeroShop::adminPrice),
                priceRows.stream().map(HeroShop::adminPrice).toList(),
                skinRows.stream().map(HeroShop::adminSkin).toList());
    }

    /** What the shop showed on {@code at}, or today. Steps still waiting for review do not count. */
    @Transactional(readOnly = true)
    public HeroShopView published(UUID heroId, String region, LocalDate at) {
        requireHero(heroId);
        requireRegion(region);

        var day = at == null ? today() : at;
        var current = latestPerMarket(prices.findByHeroIdOrderByRegionCodeAscCapturedOnDesc(heroId).stream()
                .filter(row -> !row.isNeedsReview()).toList(), day);
        var reviewed = acquisitions.findByHeroIdAndRegionCodeOrderBySkinKeyAscCapturedOnDesc(heroId, region).stream()
                .filter(row -> !row.isNeedsReview()).toList();
        var skinRows = latestPerSkin(reviewed, day).stream().map(HeroShop::publicSkin).toList();
        return new HeroShopView(region, day, price(current.get(region), HeroShop::publicPrice), skinRows,
                otherMarkets(current, region, HeroShop::publicPrice), null, null);
    }

    /**
     * How each skin of these heroes is obtained in the market today, for the public skin library: the same reviewed
     * steps {@link #published} reads, keyed by hero and then skin. A skin with no step is left out.
     */
    @Transactional(readOnly = true)
    public Map<UUID, Map<String, HeroShopView.SkinAcquisition>> publishedSkins(Collection<UUID> heroIds,
            String region) {
        if (heroIds.isEmpty()) {
            return Map.of();
        }

        var day = today();
        var rows = acquisitions
                .findByHeroIdInAndRegionCodeAndNeedsReviewFalseOrderByHeroIdAscSkinKeyAscCapturedOnDesc(heroIds,
                        region);
        Map<UUID, Map<String, HeroShopView.SkinAcquisition>> result = new LinkedHashMap<>();
        for (var row : rows) {
            if (row.getCapturedOn().isAfter(day)) {
                continue;
            }
            result.computeIfAbsent(row.getHeroId(), ignored -> new LinkedHashMap<>()).putIfAbsent(row.getSkinKey(),
                    publicSkin(row));
        }
        return result;
    }

    /**
     * What every hero costs in the market today, for the public hero library: the same reviewed step {@link #published}
     * reads for one hero. A hero with no reviewed step on or before today is left out.
     */
    @Transactional(readOnly = true)
    public HeroPricesView publishedPrices(String region) {
        requireRegion(region);

        var day = today();
        Map<UUID, HeroPricesView.Entry> latest = new LinkedHashMap<>();
        for (var row : prices.findByRegionCodeAndNeedsReviewFalseOrderByHeroIdAscCapturedOnDesc(region)) {
            if (!row.getCapturedOn().isAfter(day)) {
                latest.putIfAbsent(row.getHeroId(), new HeroPricesView.Entry(row.getHeroId(), row.getAvailability(),
                        row.getGoldPrice(), row.getVoucherPrice(), row.getCapturedOn()));
            }
        }
        return new HeroPricesView(region, day, List.copyOf(latest.values()));
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public HeroShopView.Price savePrice(UUID heroId, String region, SavePrice request) {
        var availability = EnumNames.find(HeroAvailability.class, request.availability());
        if (availability == null) {
            throw HeroValidation.invalid("Unknown hero availability.");
        }
        lockHero(heroId);
        requireRegion(region);

        var on = request.capturedOn() == null ? today() : request.capturedOn();
        var row = prices.findById(new HeroShopPriceRow.Key(heroId, region, on))
                .orElseGet(() -> new HeroShopPriceRow(heroId, region, on));
        // A market without the hero asks nothing for it.
        var released = availability != HeroAvailability.NOT_RELEASED;
        row.setAvailability(availability);
        row.setGoldPrice(released ? request.goldPrice() : null);
        row.setVoucherPrice(released ? request.voucherPrice() : null);
        row.setNeedsReview(Boolean.TRUE.equals(request.needsReview()));
        row.setNote(blankToNull(request.note()));
        row.setSourceUrl(request.sourceUrl());
        row.setUpdatedAt(clock.instant());
        var saved = prices.save(row);

        record("HERO_SHOP_PRICE_SAVED", heroId, Map.of("region", region, "capturedOn", on.toString()));
        return adminPrice(saved);
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public void deletePrice(UUID heroId, String region, LocalDate on) {
        // A missing hero has no step either, so the step check below answers it.
        heroes.lockById(heroId);
        var key = new HeroShopPriceRow.Key(heroId, region, on);
        if (!prices.existsById(key)) {
            throw new ApiException(HeroErrorCode.HERO_SHOP_ENTRY_NOT_FOUND, "This price step was not found.");
        }

        prices.deleteById(key);
        record("HERO_SHOP_PRICE_DELETED", heroId, Map.of("region", region, "capturedOn", on.toString()));
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public HeroShopView.SkinAcquisition saveSkin(UUID heroId, String skinKey, String region,
            SaveSkinAcquisition request) {
        var method = EnumNames.find(SkinAcquisitionMethod.class, request.method());
        if (method == null) {
            throw HeroValidation.invalid("Unknown skin acquisition method.");
        }
        // A missing hero has no skin either, so the skin check below answers it.
        heroes.lockById(heroId);
        if (!skins.existsById(new SkinIdentityRow.Key(heroId, skinKey))) {
            throw new ApiException(HeroErrorCode.HERO_SKIN_NOT_FOUND, "Skin was not found.");
        }
        requireRegion(region);

        var on = request.capturedOn() == null ? today() : request.capturedOn();
        var row = acquisitions.findById(new SkinAcquisitionRow.Key(heroId, skinKey, region, on))
                .orElseGet(() -> new SkinAcquisitionRow(heroId, skinKey, region, on));
        row.setMethod(method);
        // A price only belongs to a skin the shop actually sells.
        row.setVoucherPrice(method == SkinAcquisitionMethod.VOUCHER ? request.voucherPrice() : null);
        row.setEventName(method == SkinAcquisitionMethod.EVENT ? blankToNull(request.eventName()) : null);
        row.setNeedsReview(Boolean.TRUE.equals(request.needsReview()));
        row.setNote(blankToNull(request.note()));
        row.setSourceUrl(request.sourceUrl());
        row.setUpdatedAt(clock.instant());
        var saved = acquisitions.save(row);

        record("HERO_SKIN_ACQUISITION_SAVED", heroId,
                Map.of("skinKey", skinKey, "region", region, "capturedOn", on.toString()));
        return adminSkin(saved);
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public void deleteSkin(UUID heroId, String skinKey, String region, LocalDate on) {
        // A missing hero has no step either, so the step check below answers it.
        heroes.lockById(heroId);
        var key = new SkinAcquisitionRow.Key(heroId, skinKey, region, on);
        if (!acquisitions.existsById(key)) {
            throw new ApiException(HeroErrorCode.HERO_SHOP_ENTRY_NOT_FOUND, "This acquisition step was not found.");
        }

        acquisitions.deleteById(key);
        record("HERO_SKIN_ACQUISITION_DELETED", heroId,
                Map.of("skinKey", skinKey, "region", region, "capturedOn", on.toString()));
    }

    /** Rows arrive newest first within each market, so the first one on or before the day is what held there then. */
    private static Map<String, HeroShopPriceRow> latestPerMarket(List<HeroShopPriceRow> rows, LocalDate day) {
        var latest = new LinkedHashMap<String, HeroShopPriceRow>();
        rows.stream().filter(row -> !row.getCapturedOn().isAfter(day))
                .forEach(row -> latest.putIfAbsent(row.getRegionCode(), row));
        return latest;
    }

    private static HeroShopView.@Nullable Price price(@Nullable HeroShopPriceRow row,
            Function<HeroShopPriceRow, HeroShopView.Price> view) {
        return row == null ? null : view.apply(row);
    }

    private static List<HeroShopView.MarketPrice> otherMarkets(Map<String, HeroShopPriceRow> current, String region,
            Function<HeroShopPriceRow, HeroShopView.Price> view) {
        return current.values().stream().filter(row -> !row.getRegionCode().equals(region))
                .map(row -> new HeroShopView.MarketPrice(row.getRegionCode(), view.apply(row))).toList();
    }

    /** Rows arrive newest first within each skin, so the first one on or before the day is what held then. */
    private static List<SkinAcquisitionRow> latestPerSkin(List<SkinAcquisitionRow> rows, LocalDate day) {
        var latest = new LinkedHashMap<String, SkinAcquisitionRow>();
        rows.stream().filter(row -> !row.getCapturedOn().isAfter(day))
                .forEach(row -> latest.putIfAbsent(row.getSkinKey(), row));
        return List.copyOf(latest.values());
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private void requireHero(UUID heroId) {
        if (!heroes.existsById(heroId)) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    /** Shop steps have no version of their own: writers of one hero wait for each other on the hero row. */
    private void lockHero(UUID heroId) {
        if (heroes.lockById(heroId).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    private void record(String action, UUID heroId, Map<String, Object> metadata) {
        audit.record(new AuditEntry(actors.require(), action, AGGREGATE, heroId, null, null, null, null, metadata));
    }

    private static HeroShopView.Price adminPrice(HeroShopPriceRow row) {
        return new HeroShopView.Price(row.getAvailability(), row.getGoldPrice(), row.getVoucherPrice(),
                row.getCapturedOn(), row.isNeedsReview(), row.getNote(), row.getSourceUrl());
    }

    private static HeroShopView.Price publicPrice(HeroShopPriceRow row) {
        return new HeroShopView.Price(row.getAvailability(), row.getGoldPrice(), row.getVoucherPrice(),
                row.getCapturedOn(), null, null, row.getSourceUrl());
    }

    private static HeroShopView.SkinAcquisition adminSkin(SkinAcquisitionRow row) {
        return new HeroShopView.SkinAcquisition(row.getSkinKey(), row.getMethod(), row.getVoucherPrice(),
                row.getEventName(), row.getCapturedOn(), row.isNeedsReview(), row.getNote(), row.getSourceUrl());
    }

    private static HeroShopView.SkinAcquisition publicSkin(SkinAcquisitionRow row) {
        return new HeroShopView.SkinAcquisition(row.getSkinKey(), row.getMethod(), row.getVoucherPrice(),
                row.getEventName(), row.getCapturedOn(), null, null, row.getSourceUrl());
    }

    private static void requireRegion(String value) {
        if (value == null || !value.matches("[A-Z]{2,16}")) {
            throw HeroValidation.invalid("Unknown market.");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
