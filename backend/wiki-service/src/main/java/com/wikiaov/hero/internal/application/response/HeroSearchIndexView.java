package com.wikiaov.hero.internal.application.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.media.MediaAssetReference.FocalPoint;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What the Wiki's site search finds of heroes beyond the hero list, in one answer: every skin of the library and every
 * skill of the heroes readers see in a market today, each with its name in the reader's language and one picture. It
 * leaves out everything a search does not show (texts, prices, every size of a picture), so it stays small; the skin
 * library and the hero pages keep their own full reads.
 *
 * @param heroes the heroes that have skins or skills, by code
 * @param groups the groups the skins' badges are filed under, named as on the skin library
 */
public record HeroSearchIndexView(
        List<Hero> heroes,
        List<PublicSkinCatalogView.Group> groups
) {
    /** One hero, by its code and its name in the reader's language, with what the search finds of it. */
    public record Hero(
            UUID id,
            String code,
            String name,
            List<Skin> skins,
            List<Skill> skills
    ) {
    }

    /**
     * @param key      the skin's key in its hero, as the skin library names it
     * @param rarity   the code of the skin's badge, from which the Wiki reads its tier
     * @param group    the group the badge is filed under
     * @param portrait the skin's portrait, or its head or artwork when it has none; the large artwork is left out, as
     *                 only the best answer shows it and the Wiki reads it with the hero's skins then
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Skin(
            String key,
            String name,
            @Nullable String rarity,
            @Nullable String group,
            @Nullable Picture portrait
    ) {
    }

    /**
     * @param key  the skill's key in its hero, as the hero page names it
     * @param slot where it sits in the kit: 0 the passive, 1 to 3 the abilities; absent when the kit does not say
     * @param icon the skill's icon, the hero's skill image library standing in as on the hero page
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Skill(
            String key,
            @Nullable Integer slot,
            String name,
            @Nullable String icon
    ) {
    }

    /** The address of a picture, whose sized copies the Wiki derives from it (ADR-055), and where to keep it framed. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Picture(
            String url,
            @Nullable FocalPoint focalPoint
    ) {
    }
}
