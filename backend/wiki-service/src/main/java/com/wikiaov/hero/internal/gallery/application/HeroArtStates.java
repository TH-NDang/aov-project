package com.wikiaov.hero.internal.gallery.application;

import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.gallery.domain.HeroGalleryKind;
import com.wikiaov.hero.internal.gallery.persistence.HeroGalleryItemRepository;
import com.wikiaov.hero.internal.gallery.persistence.entity.HeroGalleryItem;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.RevisionState;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The states of heroes' looks and skins (ADR-056): gallery images of kind {@link HeroGalleryKind#STATE}, grouped by
 * hero and skin. Readers only see heroes with a published version, states still in use, pictures that can be served,
 * and looks left with two states or more, since one state has nothing to switch to.
 */
@Service
@Transactional(readOnly = true)
public class HeroArtStates {
    private final HeroGalleryItemRepository items;
    private final HeroStore store;
    private final MediaAssets media;

    public HeroArtStates(HeroGalleryItemRepository items, HeroStore store, MediaAssets media) {
        this.items = items;
        this.store = store;
        this.media = media;
    }

    public HeroArtStatesView published() {
        var rows = items.findByKindAndUntilPatchVariantIdIsNullOrderByHeroIdAscSortOrderAscCreatedAtAsc(
                HeroGalleryKind.STATE);
        if (rows.isEmpty()) {
            return new HeroArtStatesView(List.of());
        }

        var heroIds = rows.stream().map(HeroGalleryItem::getHeroId).collect(Collectors.toSet());
        var published = store.revisions(heroIds).stream()
                .filter(revision -> revision.state() == RevisionState.PUBLISHED)
                .map(HeroRevisionView::heroId)
                .collect(Collectors.toSet());
        var assets = media.findAll(rows.stream().map(HeroGalleryItem::getAssetId).collect(Collectors.toSet()));

        Map<Key, List<HeroArtStatesView.State>> looks = new LinkedHashMap<>();
        for (var row : rows) {
            var asset = assets.get(row.getAssetId());
            if (!published.contains(row.getHeroId()) || asset == null || !asset.usable() || row.getCaption() == null) {
                continue;
            }
            looks.computeIfAbsent(new Key(row.getHeroId(), row.getPartKey()), ignored -> new ArrayList<>())
                    .add(new HeroArtStatesView.State(row.getCaption(), asset));
        }

        var result = looks.entrySet().stream()
                .filter(look -> look.getValue().size() >= 2)
                .map(look -> new HeroArtStatesView.Look(look.getKey().heroId(), look.getKey().skinKey(),
                        List.copyOf(look.getValue())))
                .toList();
        return new HeroArtStatesView(result);
    }

    private record Key(
            UUID heroId,
            @Nullable String skinKey
    ) {
        private Key {
            Objects.requireNonNull(heroId, "heroId");
        }
    }
}
