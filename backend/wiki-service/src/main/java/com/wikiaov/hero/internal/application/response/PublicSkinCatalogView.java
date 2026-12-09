package com.wikiaov.hero.internal.application.response;

import com.wikiaov.hero.internal.badges.domain.SkinBadgeGroupKind;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.platform.PageSlice;
import java.util.List;
import java.util.UUID;

public record PublicSkinCatalogView(
        PageSlice<Entry> page,
        List<Filter> heroes,
        List<Filter> rarities,
        List<Group> groups
) {
    public record Filter(
            String code,
            String name
    ) {
    }

    /** A group the badges of the catalog are filed under: a rank ladder or a theme such as rank rewards. */
    public record Group(
            String code,
            SkinBadgeGroupKind kind,
            String name
    ) {
    }

    public record Badge(
            String code,
            String name,
            String actualLocale,
            MediaAssetReference icon,
            String group
    ) {
    }

    /** How the skin is obtained in the market today; only a skin sold for vouchers has a price. */
    public record Acquisition(
            SkinAcquisitionMethod method,
            Integer voucherPrice
    ) {
    }

    /** @param release when the skin came out in the market read; absent until recorded (ADR-052) */
    public record Entry(
            UUID heroId,
            String heroCode,
            String heroName,
            MediaAssetReference heroHead,
            String skinKey,
            String name,
            String actualLocale,
            String rarityCode,
            Badge badge,
            MediaAssetReference portrait,
            MediaAssetReference head,
            MediaAssetReference art,
            boolean unscopedBaseline,
            Acquisition acquisition,
            HeroReleaseView.Public release
    ) {
    }
}
