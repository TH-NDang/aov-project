package com.wikiaov.hero.internal.authoring.application;

import com.wikiaov.hero.internal.authoring.application.HeroImageCommands.ImageRemoval;
import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.ImageOption;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Skin;
import com.wikiaov.hero.internal.domain.HeroContent.Skins;
import com.wikiaov.hero.internal.domain.HeroImages;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Takes image options off the hero or its skins. Only options already attached go, never a main image. */
final class HeroImageRemovals {
    private HeroImageRemovals() {
    }

    static Bindings remove(Bindings content, List<ImageRemoval> removals) {
        return new Bindings(content.bindings(), content.sources(),
                without(content.images(), content.bindings(), removals, "the hero"));
    }

    static Skins remove(Skins content, List<ImageRemoval> removals) {
        Map<String, List<ImageRemoval>> bySkin = new LinkedHashMap<>();
        removals.forEach(removal -> bySkin.computeIfAbsent(removal.skinKey(), key -> new ArrayList<>()).add(removal));
        var keys = content.skins().stream().map(Skin::skinKey).toList();
        bySkin.keySet().stream().filter(key -> !keys.contains(key)).findFirst().ifPresent(key -> {
            throw HeroValidation.invalid("The draft has no skin " + key + ".");
        });
        return new Skins(content.skins().stream().map(skin -> {
            var mine = bySkin.get(skin.skinKey());
            return mine == null
                    ? skin
                    : new Skin(skin.skinKey(), skin.displayOrder(), skin.artAssetId(), skin.rarityCode(),
                            skin.translations(), skin.headAssetId(), skin.portraitAssetId(),
                            without(skin.images(), HeroImages.mains(skin), mine, "skin " + skin.skinKey()));
        }).toList(), content.sources());
    }

    private static Map<MediaRole, List<ImageOption>> without(Map<MediaRole, List<ImageOption>> images,
            Map<MediaRole, UUID> main, List<ImageRemoval> removals, String owner) {
        Map<MediaRole, List<ImageOption>> options = new EnumMap<>(MediaRole.class);
        images.forEach((role, list) -> options.put(role, new ArrayList<>(list)));
        for (var removal : removals) {
            var role = removal.role();
            if (removal.assetId().equals(main.get(role))) {
                throw HeroValidation.invalid("The image is the main " + role + " image of " + owner
                        + ". Choose another main image before removing it.");
            }
            var list = options.get(role);
            if (list == null || !list.removeIf(option -> option.assetId().equals(removal.assetId()))) {
                throw HeroValidation.invalid("The image is not a " + role + " image of " + owner + ".");
            }
        }
        Map<MediaRole, List<ImageOption>> result = new EnumMap<>(MediaRole.class);
        options.forEach((role, list) -> {
            if (!list.isEmpty()) {
                result.put(role, List.copyOf(list));
            }
        });
        return result;
    }
}
