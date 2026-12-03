package com.wikiaov.hero.internal.history.infrastructure;

import com.wikiaov.hero.internal.history.persistence.HeroHistoryEntryRepository;
import com.wikiaov.hero.internal.history.persistence.entity.HeroHistoryEntry;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** A picture of a moment in a hero's history is in use: readers see it in the hero's history (ADR-044). */
@Component
public class HeroHistoryMediaUsageProvider implements MediaUsageProvider {
    private final HeroHistoryEntryRepository entries;

    public HeroHistoryMediaUsageProvider(HeroHistoryEntryRepository entries) {
        this.entries = entries;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MediaUsage> findUsages(UUID assetId) {
        return entries.findByImage(assetId).stream().map(HeroHistoryMediaUsageProvider::usage).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        Map<UUID, List<MediaUsage>> usages = new HashMap<>();
        for (var entry : entries.findAll()) {
            for (var image : entry.getImages()) {
                usages.computeIfAbsent(image.getAssetId(), ignored -> new ArrayList<>()).add(usage(entry));
            }
        }
        return usages;
    }

    private static MediaUsage usage(HeroHistoryEntry entry) {
        return new MediaUsage("HERO", "HERO", entry.getHeroId(), null, "HISTORY:" + entry.getKind(),
                MediaUsageScope.CURRENT).named(null, entry.getFormerName());
    }
}
