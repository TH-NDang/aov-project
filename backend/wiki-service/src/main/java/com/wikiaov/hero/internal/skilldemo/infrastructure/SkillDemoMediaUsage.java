package com.wikiaov.hero.internal.skilldemo.infrastructure;

import com.wikiaov.hero.internal.skilldemo.persistence.SkillDemoRepository;
import com.wikiaov.hero.internal.skilldemo.persistence.entity.SkillDemo;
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

/** Both files of an ability's clip are in use: readers see them on the hero page. */
@Component
class SkillDemoMediaUsage implements MediaUsageProvider {
    private final SkillDemoRepository demos;

    SkillDemoMediaUsage(SkillDemoRepository demos) {
        this.demos = demos;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MediaUsage> findUsages(UUID assetId) {
        return demos.findByAsset(assetId).stream().map(demo -> usage(demo, assetId)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        Map<UUID, List<MediaUsage>> usages = new HashMap<>();
        for (var demo : demos.findAll()) {
            for (UUID assetId : List.of(demo.getVideoAssetId(), demo.getStillAssetId())) {
                usages.computeIfAbsent(assetId, ignored -> new ArrayList<>()).add(usage(demo, assetId));
            }
        }
        return usages;
    }

    private static MediaUsage usage(SkillDemo demo, UUID assetId) {
        String role = assetId.equals(demo.getVideoAssetId()) ? "SKILL_DEMO" : "SKILL_DEMO_STILL";
        return new MediaUsage("HERO", "HERO", demo.getHeroId(), null, role + ":" + demo.getDemoKey(),
                MediaUsageScope.CURRENT);
    }
}
