package com.wikiaov.terminology.internal.clip.infrastructure;

import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.platform.CatalogLocales;
import com.wikiaov.terminology.internal.clip.persistence.TermClipRepository;
import com.wikiaov.terminology.internal.clip.persistence.entity.TermClip;
import com.wikiaov.terminology.internal.slug.application.TermSlugs;
import com.wikiaov.terminology.internal.slug.persistence.TermSlugRepository;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Both files of a term's clip are in use: readers see them on the glossary page. */
@Component
class TermClipMediaUsage implements MediaUsageProvider {
    private final TermClipRepository clips;
    private final TermSlugRepository terms;

    TermClipMediaUsage(TermClipRepository clips, TermSlugRepository terms) {
        this.clips = clips;
        this.terms = terms;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MediaUsage> findUsages(UUID assetId) {
        var using = clips.findByAsset(assetId);
        var names = names(using);
        return using.stream().map(clip -> usage(clip, assetId, names)).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        var all = clips.findAll();
        var names = names(all);
        Map<UUID, List<MediaUsage>> usages = new HashMap<>();
        for (var clip : all) {
            for (UUID assetId : List.of(clip.getVideoAssetId(), clip.getStillAssetId())) {
                usages.computeIfAbsent(assetId, ignored -> new ArrayList<>()).add(usage(clip, assetId, names));
            }
        }
        return usages;
    }

    private Map<String, String> names(Collection<TermClip> of) {
        if (of.isEmpty()) {
            return Map.of();
        }
        var keys = of.stream().map(TermClip::getReferenceKey).toList();
        return terms.names(TermSlugs.TERM_KIND, keys).stream()
                .filter(name -> name.getLocale().equals(CatalogLocales.DEFAULT))
                .collect(Collectors.toMap(TermSlugRepository.Name::getReferenceKey, TermSlugRepository.Name::getName));
    }

    private static MediaUsage usage(TermClip clip, UUID assetId, Map<String, String> names) {
        String role = assetId.equals(clip.getVideoAssetId()) ? "CLIP" : "CLIP_STILL";
        String name = names.getOrDefault(clip.getReferenceKey(), clip.getReferenceKey());
        return new MediaUsage("TERMINOLOGY", "TERM", clip.getId(), null, role + ":" + clip.getReferenceKey(),
                MediaUsageScope.CURRENT).named(name, null);
    }
}
