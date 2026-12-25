package com.wikiaov.item.internal.oldicon.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.item.internal.application.ItemErrorCode;
import com.wikiaov.item.internal.catalog.persistence.ItemIdentityRepository;
import com.wikiaov.item.internal.oldicon.persistence.ItemOldIconRepository;
import com.wikiaov.item.internal.oldicon.persistence.entity.ItemOldIcon;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The icons an item had before the one in play (ADR-085). Editors add and remove them at once, without publishing the
 * item; the Wiki shows them on the item's page.
 */
@Service
@Transactional(readOnly = true)
public class ItemOldIcons {
    private final ItemOldIconRepository icons;
    private final ItemIdentityRepository identities;
    private final MediaAssets media;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public ItemOldIcons(ItemOldIconRepository icons, ItemIdentityRepository identities, MediaAssets media,
            CurrentActor actors, AuditLog audit, Clock clock) {
        this.icons = icons;
        this.identities = identities;
        this.media = media;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    /** What readers see: items with a published version and at least one old icon that can be served. */
    public ItemOldIconsView published() {
        var rows = icons.ofPublishedItems();
        if (rows.isEmpty()) {
            return new ItemOldIconsView(List.of());
        }

        var assets = media.findAll(rows.stream().map(ItemOldIcon::getAssetId).collect(Collectors.toSet()));
        Map<UUID, List<MediaAssetReference>> images = new LinkedHashMap<>();
        for (var row : rows) {
            var asset = assets.get(row.getAssetId());
            if (asset != null && asset.usable()) {
                images.computeIfAbsent(row.getItemId(), ignored -> new ArrayList<>()).add(asset);
            }
        }

        return new ItemOldIconsView(images.entrySet().stream()
                .map(item -> new ItemOldIconsView.OldLook(item.getKey(), List.copyOf(item.getValue())))
                .toList());
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public ItemOldIconsView.Admin read(UUID itemId) {
        if (!identities.existsById(itemId)) {
            throw notFound();
        }
        return admin(itemId);
    }

    /** Keeps {@code assetId} as an old icon of the item; one it already has changes nothing. */
    @Transactional
    @PreAuthorize("hasAuthority('item:publish')")
    public ItemOldIconsView.Admin add(UUID itemId, UUID assetId) {
        identities.lockById(itemId).orElseThrow(ItemOldIcons::notFound);
        if (icons.findByItemIdAndAssetId(itemId, assetId).isPresent()) {
            return admin(itemId);
        }
        if (media.find(assetId)
                .filter(asset -> asset.usable() && asset.semanticType() == MediaSemanticType.ITEM_ICON)
                .isEmpty()) {
            throw new ApiException(ItemErrorCode.ITEM_INVALID_CONTENT, "An old icon must be an uploaded item icon.");
        }

        var actor = actors.require();
        icons.saveAndFlush(ItemOldIcon.of(itemId, assetId, actor.issuer(), actor.subject(), clock.instant()));
        audit.record(new AuditEntry(actor, "ITEM_OLD_ICON_ADDED", CatalogAggregates.ITEM, itemId, null, null, null,
                null, Map.of("assetId", assetId)));

        return admin(itemId);
    }

    /** Takes an old icon off the item; its picture stays in media. One the item does not have changes nothing. */
    @Transactional
    @PreAuthorize("hasAuthority('item:publish')")
    public ItemOldIconsView.Admin remove(UUID itemId, UUID assetId) {
        identities.lockById(itemId).orElseThrow(ItemOldIcons::notFound);
        var icon = icons.findByItemIdAndAssetId(itemId, assetId);
        if (icon.isEmpty()) {
            return admin(itemId);
        }

        icons.delete(icon.get());
        icons.flush();
        audit.record(new AuditEntry(actors.require(), "ITEM_OLD_ICON_REMOVED", CatalogAggregates.ITEM, itemId, null,
                null, null, null, Map.of("assetId", assetId)));

        return admin(itemId);
    }

    private ItemOldIconsView.Admin admin(UUID itemId) {
        return new ItemOldIconsView.Admin(icons.findByItemIdOrderByAddedAtAscIdAsc(itemId).stream()
                .map(ItemOldIcon::getAssetId)
                .toList());
    }

    private static ApiException notFound() {
        return new ApiException(ItemErrorCode.ITEM_NOT_FOUND, "The catalog entry was not found.");
    }
}
