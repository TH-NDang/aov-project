package com.wikiaov.hero.internal.gallery.application;

import com.wikiaov.media.MediaAssetReference;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** The looks that go through states, for lists that show the states in turn (ADR-056). */
public record HeroArtStatesView(
        List<Look> items
) {

    /**
     * @param heroId  the hero, or the form of a hero with forms
     * @param skinKey the skin whose states these are, or {@code null} for the hero's own look
     * @param states  two or more, in the order lists show them
     */
    public record Look(
            UUID heroId,
            @Nullable String skinKey,
            List<State> states
    ) {
    }

    /**
     * @param label the state's name, such as the male or the female body
     * @param image the picture of the state
     */
    public record State(
            String label,
            MediaAssetReference image
    ) {
    }
}
