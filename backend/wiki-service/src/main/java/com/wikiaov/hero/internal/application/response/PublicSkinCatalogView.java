package com.wikiaov.hero.internal.application.response;

import com.wikiaov.hero.internal.badges.domain.SkinBadgeGroupKind;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import com.wikiaov.hero.internal.shop.domain.SkinAcquisitionMethod;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.platform.PageSlice;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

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

    /**
     * The markets known to have the skin and those known not to, in code order (ADR-072). A market in neither is
     * unknown, never assumed.
     */
    public record Markets(
            List<String> released,
            List<String> notReleased
    ) {
    }

    /**
     * @param translatedFrom the game's name the Wiki translated {@code name} from; absent for the game's own
     * @param release when the skin came out in the market read; absent until recorded (ADR-053)
     * @param markets where the skin exists; absent while no market is recorded
     */
    public record Entry(
            UUID heroId,
            String heroCode,
            String heroName,
            MediaAssetReference heroHead,
            String skinKey,
            String name,
            @Nullable String translatedFrom,
            String actualLocale,
            String rarityCode,
            Badge badge,
            MediaAssetReference portrait,
            MediaAssetReference head,
            MediaAssetReference art,
            boolean unscopedBaseline,
            Acquisition acquisition,
            HeroReleaseView.Public release,
            @Nullable Markets markets
    ) {
    }
}
