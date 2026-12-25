package com.wikiaov.hero.internal.skins.application;

import com.wikiaov.hero.internal.authoring.persistence.PublishedHeroRepository;
import com.wikiaov.hero.internal.authoring.persistence.PublishedHeroRepository.Published;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.BadgeText;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.Skin;
import com.wikiaov.hero.internal.skins.persistence.PublicSkinCatalogRepository.SkinText;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.ReachedPatches;
import com.wikiaov.platform.CatalogLocales;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Reads the skins of the revision readers have now of every hero in a bounded number of queries. The hero's own first
 * look is left out, as in the public library: it has no name, badge or release of its own.
 */
@Service
@Transactional(readOnly = true)
public class SkinSheet {
    private final PublishedHeroRepository heroes;
    private final PublicSkinCatalogRepository content;
    private final MediaAssets media;
    private final GameplayContexts contexts;
    private final Clock clock;

    public SkinSheet(PublishedHeroRepository heroes, PublicSkinCatalogRepository content, MediaAssets media,
            GameplayContexts contexts, Clock clock) {
        this.heroes = heroes;
        this.content = content;
        this.media = media;
        this.contexts = contexts;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public SkinSheetView read() {
        var published = ReachedPatches.at(contexts, clock.instant()).current(heroes.published()).stream()
                .filter(hero -> hero.getSkinsRevisionId() != null).toList();
        var ids = published.stream().map(Published::getSkinsRevisionId).toList();
        if (ids.isEmpty()) {
            return new SkinSheetView(List.of(), List.of());
        }

        var skins = content.skins(ids).stream().collect(Collectors.groupingBy(Skin::getSkinsId));
        var names = content.skinTexts(ids).stream().sorted(Comparator.comparing(SkinText::getLocale))
                .collect(Collectors.groupingBy(SkinSheet::textKey,
                        Collectors.mapping(text -> new SkinSheetView.Name(text.getLocale(), text.getName()),
                                Collectors.toList())));
        var badges = badges(skins.values().stream().flatMap(List::stream).toList());
        var pictures = media.findAll(Stream.concat(
                skins.values().stream().flatMap(List::stream).map(SkinSheet::picture),
                badges.stream().map(BadgeText::getIconId)).filter(Objects::nonNull).collect(Collectors.toSet()));

        var rows = new ArrayList<SkinSheetView.Skin>();
        for (var hero : published) {
            for (var skin : skins.getOrDefault(hero.getSkinsRevisionId(), List.of())) {
                if (PublicSkinCatalog.isBaseAppearance(hero.getCode(), skin.getSkinKey())) {
                    continue;
                }

                rows.add(new SkinSheetView.Skin(hero.getOwnerId(), skin.getSkinKey(), skin.getRarityCode(),
                        names.getOrDefault(textKey(skin), List.of()), url(pictures, picture(skin))));
            }
        }
        return new SkinSheetView(rows, badges.stream()
                .map(badge -> new SkinSheetView.Badge(badge.getCode(), badge.getName(),
                        url(pictures, badge.getIconId())))
                .toList());
    }

    /** One text for each badge in use, the Vietnamese one where it has one. */
    private List<BadgeText> badges(List<Skin> skins) {
        var codes = skins.stream().map(Skin::getRarityCode).filter(Objects::nonNull).distinct().toList();
        if (codes.isEmpty()) {
            return List.of();
        }

        var preferred = Comparator.comparing((BadgeText text) -> !CatalogLocales.DEFAULT.equals(text.getLocale()))
                .thenComparing(BadgeText::getLocale);
        return content.badgeTexts(codes).stream().collect(Collectors.groupingBy(BadgeText::getCode)).values().stream()
                .map(texts -> texts.stream().min(preferred).orElseGet(texts::getFirst))
                .sorted(Comparator.comparing(BadgeText::getCode)).toList();
    }

    private static @Nullable UUID picture(Skin skin) {
        return Stream.of(skin.getHeadId(), skin.getPortraitId(), skin.getArtId()).filter(Objects::nonNull).findFirst()
                .orElse(null);
    }

    private static @Nullable String url(Map<UUID, MediaAssetReference> pictures, @Nullable UUID id) {
        var picture = id == null ? null : pictures.get(id);
        return picture != null && picture.usable() ? picture.currentVersion().url() : null;
    }

    private static String textKey(SkinText text) {
        return text.getSkinsId() + "/" + text.getSkinKey();
    }

    private static String textKey(Skin skin) {
        return skin.getSkinsId() + "/" + skin.getSkinKey();
    }
}
