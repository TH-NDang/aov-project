package com.wikiaov.item.internal.oldicon.infrastructure;

import com.wikiaov.item.internal.oldicon.persistence.ItemOldIconRepository;
import com.wikiaov.item.internal.oldicon.persistence.entity.ItemOldIcon;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** An old icon of an item is in use: readers see it on the item's page (ADR-085). */
@Component
public class ItemOldIconMediaUsageProvider implements MediaUsageProvider {
    private final ItemOldIconRepository icons;

    public ItemOldIconMediaUsageProvider(ItemOldIconRepository icons) {
        this.icons = icons;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MediaUsage> findUsages(UUID assetId) {
        return icons.findByAssetId(assetId).stream().map(ItemOldIconMediaUsageProvider::usage).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        return icons.findAll().stream().collect(Collectors.groupingBy(ItemOldIcon::getAssetId,
                Collectors.mapping(ItemOldIconMediaUsageProvider::usage, Collectors.toList())));
    }

    private static MediaUsage usage(ItemOldIcon icon) {
        return new MediaUsage("ITEM", "ITEM", icon.getItemId(), null, "OLD_ICON", MediaUsageScope.CURRENT);
    }
}
