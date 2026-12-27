package com.wikiaov.platform;

import java.util.Set;

/**
 * Audit aggregate types whose changes can alter a cached catalog read model. A write records one of these names in
 * its {@code AuditEntry}; {@link CatalogCacheChanges} then moves the cache epoch in the same transaction. A type that
 * is not listed in {@link #CACHED} leaves the cache as it is, so a new catalog type must be added here.
 */
public final class CatalogAggregates {
    public static final String HERO = "HERO";
    public static final String ITEM = "ITEM";
    public static final String ARCANA = "ARCANA";
    public static final String SPELL = "SPELL";
    public static final String ENCHANTMENT = "ENCHANTMENT";
    public static final String PATCH = "PATCH";
    public static final String REGION = "REGION";
    public static final String RANKED_SEASON = "RANKED_SEASON";
    public static final String REFERENCE_SETTINGS = "REFERENCE_SETTINGS";
    public static final String MEDIA_ASSET = "MEDIA_ASSET";
    public static final String SKIN_BADGE = "SKIN_BADGE";
    public static final String SKIN_BADGE_GROUP = "SKIN_BADGE_GROUP";
    public static final String ITEM_METADATA = "ITEM_METADATA";
    public static final String ENCHANTMENT_METADATA = "ENCHANTMENT_METADATA";
    public static final String HERO_STAT_RULE = "HERO_STAT_RULE";
    /** How a hero is priced and its skins obtained; the skin library shows the latter. */
    public static final String HERO_SHOP = "HERO_SHOP";
    /** When a hero and its skins came out in a market; the skin library groups skins by it. */
    public static final String HERO_RELEASE = "HERO_RELEASE";
    /** The lines of a skin's detail panel in a market; the Wiki's skin card shows them. */
    public static final String HERO_SKIN_FEATURES = "HERO_SKIN_FEATURES";
    /** What sentences of the recorded hero changes say in one more language; the patch pages show it. */
    public static final String HERO_CHANGE_TEXT = "HERO_CHANGE_TEXT";
    /** A public slug written by any catalog: an editor's change or the rows one fill created (PublicSlugs). */
    public static final String PUBLIC_SLUG = "PUBLIC_SLUG";

    public static final Set<String> CACHED = Set.of(HERO, ITEM, ARCANA, SPELL, ENCHANTMENT, PATCH, REGION,
            RANKED_SEASON, REFERENCE_SETTINGS, MEDIA_ASSET, SKIN_BADGE, SKIN_BADGE_GROUP, ITEM_METADATA,
            ENCHANTMENT_METADATA, HERO_STAT_RULE, HERO_SHOP, HERO_RELEASE, HERO_SKIN_FEATURES,
            HERO_CHANGE_TEXT, PUBLIC_SLUG);

    private CatalogAggregates() {
    }
}
