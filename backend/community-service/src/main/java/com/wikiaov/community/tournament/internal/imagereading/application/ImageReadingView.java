package com.wikiaov.community.tournament.internal.imagereading.application;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What the image reader found in a picture, as references of the game's catalogue and of its teams and players
 * (ADR-045).
 *
 * @param width
 *            the picture's width in pixels; boxes are in these pixels
 * @param height
 *            the picture's height in pixels
 * @param found
 *            the things found, each once per place
 * @param missingIcons
 *            icons of the catalogue that could not be read, so their things could not be found
 */
public record ImageReadingView(
        int width,
        int height,
        List<Found> found,
        int missingIcons
) {
    public ImageReadingView {
        found = List.copyOf(found);
    }

    /** The lists of the catalogue a found thing comes from, and the teams and players of the game. */
    public enum Kind {
        HERO,
        ITEM,
        ENCHANTMENT,
        SPELL,
        ARCANA,
        TEAM,
        PLAYER
    }

    /** How a thing was found: by its icon, or by its name in the text of the picture. */
    public enum Source {
        ICON,
        TEXT
    }

    /**
     * One thing found. {@code sure} when it scored high and far above anything else; {@code alternatives} are the
     * other things the place could show, closest first. A name read from text carries its line and, when the line
     * gives one, a count. {@code grey} when a hero is drawn in grey, as a screen draws a ban; a player read by name
     * carries the {@code lane} of the lane mark beside the name.
     */
    public record Found(
            Kind kind,
            UUID id,
            Box box,
            double score,
            boolean sure,
            List<Alternative> alternatives,
            Source source,
            @JsonInclude(JsonInclude.Include.NON_NULL) String text,
            @JsonInclude(JsonInclude.Include.NON_NULL) Integer count,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean grey,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Lane lane
    ) {
        public Found {
            alternatives = List.copyOf(alternatives);
        }
    }

    public record Box(
            double x,
            double y,
            double width,
            double height
    ) {
    }

    public record Alternative(
            Kind kind,
            UUID id
    ) {
    }
}
