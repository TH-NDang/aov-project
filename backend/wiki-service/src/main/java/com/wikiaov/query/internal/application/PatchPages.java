package com.wikiaov.query.internal.application;

import com.wikiaov.hero.HeroChangeQueries;
import com.wikiaov.item.ItemShopQueries;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.patch.PatchCatalog;
import com.wikiaov.patch.PublishedPatch;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogChangeProvider;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.PlatformErrorCode;
import com.wikiaov.spell.SpellChangeQueries;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;

/** The public patch pages: the list, one patch and the changes it made to one catalog domain (03, Patch APIs). */
@Service
public class PatchPages {
    private static final Set<String> LEGACY_DOMAINS = Set.of("HERO", "SPELL");

    private final PatchCatalog patches;
    private final HeroChangeQueries heroes;
    private final SpellChangeQueries spells;
    private final List<CatalogChangeProvider> catalogs;
    private final MediaAssets media;
    private final ItemShopQueries shop;

    public PatchPages(PatchCatalog patches, HeroChangeQueries heroes, SpellChangeQueries spells,
            List<CatalogChangeProvider> catalogs, MediaAssets media, ItemShopQueries shop) {
        this.patches = patches;
        this.heroes = heroes;
        this.spells = spells;
        this.catalogs = catalogs;
        this.media = media;
        this.shop = shop;
    }

    public PageSlice<PublishedPatch> list(String region, String locale, int page, int size) {
        return patches.list(region, locale, page, size);
    }

    public PublishedPatch detail(UUID id, String region, String locale) {
        return patches.published(id, region, locale);
    }

    /** One page of the changes a patch made to one domain, in the order the domain's provider returns them. */
    public PatchChangesPage changes(UUID id, String region, String locale, String domain,
            @Nullable UUID patchVariantId, int page, int size) {
        Optional<CatalogChangeProvider> provider = provider(domain);

        var patch = patchVariantId == null
                ? patches.published(id, region, locale)
                : patches.publishedVariant(id, patchVariantId, region, locale);
        UUID variant = patch.variantId();
        List<?> all = changes(domain, provider, patch.rulesetId(), variant, locale);

        // Paged in memory: the items are composed from the hero changes, the spell removals and the domain's provider.
        var slice = PageSlice.of(all, page, size);
        return new PatchChangesPage(patch, variant, patch.effectiveAt(), slice.items(), page, size,
                slice.totalElements());
    }

    /** The patches on the game's test server that the market has not reached yet, newest first (ADR-052). */
    public PageSlice<PublishedPatch> testServer(String region, String locale, int page, int size) {
        return PageSlice.of(patches.testServer(region, locale), page, size);
    }

    /**
     * One page of what a patch on the test server changes in one domain: the lines recorded from the test server notes,
     * which may still change before the patch comes out. Heroes and entries that are not out yet have no public page,
     * so their rows carry the pictures the page draws, and an item's row says where the shop of that patch sells it.
     */
    public PatchChangesPage testServerChanges(UUID variantId, String region, String locale, String domain, int page,
            int size) {
        Optional<CatalogChangeProvider> provider = provider(domain);

        var patch = patches.testServerPatch(variantId, region, locale);
        List<?> all = domain.equals("HERO")
                ? heroes.onTestServer(variantId, locale)
                : testServerRows(domain, provider, patch.rulesetId(), variantId, locale);

        var slice = PageSlice.of(all, page, size);
        return new PatchChangesPage(patch, variantId, patch.effectiveAt(), slice.items(), page, size,
                slice.totalElements());
    }

    private List<Map<String, Object>> testServerRows(String domain, Optional<CatalogChangeProvider> provider,
            UUID rulesetId, UUID variant, String locale) {
        var rows = PublishedCatalogChanges.withIcons(catalogChanges(domain, provider, rulesetId, variant, locale),
                media);
        return domain.equals("ITEM")
                ? PublishedCatalogChanges.withShopPositions(rows, shop.ofPatch(rulesetId, variant))
                : rows;
    }

    /**
     * Whether a published variant changed one domain: its patch page would list at least one change with a kind. A hero
     * entry counts once an editor assessed it or it records a line, as the Wiki marks it.
     */
    boolean changed(String domain, UUID rulesetId, UUID variant) {
        Optional<CatalogChangeProvider> provider = provider(domain);
        if (domain.equals("HERO")) {
            return heroes.forVariant(variant, CatalogLocales.DEFAULT).stream()
                    .anyMatch(entry -> entry.overallKind() != null || !entry.changes().isEmpty());
        }
        return !changes(domain, provider, rulesetId, variant, CatalogLocales.DEFAULT).isEmpty();
    }

    /** Refuses a domain without a change provider, before anything is read for it. */
    void requireDomain(String domain) {
        provider(domain);
    }

    private Optional<CatalogChangeProvider> provider(String domain) {
        Optional<CatalogChangeProvider> provider = catalogs.stream()
                .filter(catalog -> domain.equals(catalog.domain())).findFirst();
        if (!LEGACY_DOMAINS.contains(domain) && provider.isEmpty()) {
            throw new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER,
                    "This domain does not have an implemented change provider.");
        }
        return provider;
    }

    private List<?> changes(String domain, Optional<CatalogChangeProvider> provider, UUID rulesetId, UUID variant,
            String locale) {
        if (domain.equals("HERO")) {
            return heroes.forVariant(variant, locale);
        }
        return catalogChanges(domain, provider, rulesetId, variant, locale);
    }

    private List<Map<String, Object>> catalogChanges(String domain, Optional<CatalogChangeProvider> provider,
            UUID rulesetId, UUID variant, String locale) {
        List<Map<String, Object>> legacy = domain.equals("SPELL") ? spells.forVariant(variant, locale) : List.of();
        return provider.map(catalog -> PublishedCatalogChanges.forVariant(catalog, rulesetId,
                variant, locale, legacy)).orElse(legacy);
    }
}
