package com.wikiaov.hero.internal.change.application;

import com.wikiaov.hero.HeroChangeEntry;
import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.sections.persistence.HeroSections;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.RevisionState;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** The pictures of heroes a patch on the test server introduces, which have no public page to read them from. */
@Component
class UpcomingHeroMedia {
    private final HeroStore store;
    private final HeroSections sections;
    private final MediaAssets media;

    UpcomingHeroMedia(HeroStore store, HeroSections sections, MediaAssets media) {
        this.store = store;
        this.sections = sections;
        this.media = media;
    }

    /** The entries, each introduced hero's with the usable pictures its newest revision in the ruleset binds. */
    List<HeroChangeEntry> addTo(List<HeroChangeEntry> entries, UUID rulesetId) {
        var introduced = entries.stream().filter(HeroChangeEntry::introducesHero).map(HeroChangeEntry::heroId).toList();
        if (introduced.isEmpty()) {
            return entries;
        }

        var bindings = new HashMap<UUID, Map<MediaRole, UUID>>();
        // Newest revision first, so the first one of each hero wins.
        store.revisions(introduced).stream()
                .filter(revision -> revision.rulesetId().equals(rulesetId)
                        && revision.state() != RevisionState.DISCARDED)
                .forEach(revision -> bindings.computeIfAbsent(revision.heroId(), id -> bindings(revision)));
        var assets = media.findAll(bindings.values().stream().flatMap(roles -> roles.values().stream()).toList());

        return entries.stream()
                .map(entry -> entry.introducesHero()
                        ? entry.withMedia(usable(bindings.getOrDefault(entry.heroId(), Map.of()), assets))
                        : entry)
                .toList();
    }

    private Map<MediaRole, UUID> bindings(HeroRevisionView revision) {
        var section = revision.sections().get(HeroSection.MEDIA_BINDINGS);
        return section == null
                ? Map.of()
                : ((Bindings) sections.content(HeroSection.MEDIA_BINDINGS, section)).bindings();
    }

    private static Map<MediaRole, MediaAssetReference> usable(Map<MediaRole, UUID> roles,
            Map<UUID, MediaAssetReference> assets) {
        var result = new EnumMap<MediaRole, MediaAssetReference>(MediaRole.class);
        roles.forEach((role, id) -> {
            var asset = assets.get(id);
            if (asset != null && asset.usable()) {
                result.put(role, asset);
            }
        });
        return result;
    }
}
