package com.wikiaov.community.tournament.internal.imagereading.application.port;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The image reader of the match recorder (ADR-045, {@code infra/image-reader}): finds the things of a catalogue in a
 * picture by their icons, teams by their logos, and arcana, players and teams by their names. Calls leave the service,
 * so they must never run inside a database transaction.
 */
public interface ImageReader {
    /**
     * Reads one picture.
     *
     * @param image
     *            the bytes of a PNG, JPEG or WebP picture
     * @param things
     *            what to look for
     * @param text
     *            whether to read the text of the picture for names, which takes longer
     * @throws Unavailable
     *             when the reader cannot be reached or fails
     * @throws Refused
     *             when the reader cannot read the picture
     */
    Reading read(byte[] image, List<Thing> things, boolean text);

    /**
     * A thing to look for. {@code kind} is {@code hero}, {@code item}, {@code enchantment}, {@code spell},
     * {@code arcana}, {@code team} or {@code player}; the first icon is searched for everywhere, the others (a hero's
     * skins) only confirm a find, and every icon of a team is one of its logos. {@code names} are other names the
     * thing goes by in text. A hero's portrait finds it where a screen shows it banned: grey, cut square from the
     * portrait.
     */
    record Thing(
            String kind,
            String id,
            String name,
            List<String> names,
            List<String> icons,
            @Nullable String portrait
    ) {
        public Thing {
            name = name == null ? "" : name;
            names = List.copyOf(names);
            icons = List.copyOf(icons);
        }

        public Thing(String kind, String id, String name, List<String> names, List<String> icons) {
            this(kind, id, name, names, icons, null);
        }

        public Thing(String kind, String id, String name, List<String> icons) {
            this(kind, id, name, List.of(), icons, null);
        }
    }

    record Reading(
            int width,
            int height,
            List<Found> found,
            int missingIcons
    ) {
        public Reading {
            found = List.copyOf(found);
        }
    }

    /**
     * A thing found, its box in the picture's pixels and, read from text, the line and the count on it. {@code grey}
     * when a hero is drawn in grey, as a screen draws a ban; {@code lane} the lane mark beside a player's name.
     */
    record Found(
            String kind,
            String id,
            double x,
            double y,
            double width,
            double height,
            double score,
            boolean sure,
            List<Alternative> alternatives,
            String by,
            @Nullable String text,
            @Nullable Integer count,
            boolean grey,
            @Nullable String lane
    ) {
        public Found {
            alternatives = List.copyOf(alternatives);
        }

        public Found(String kind, String id, double x, double y, double width, double height, double score,
                boolean sure, List<Alternative> alternatives, String by, @Nullable String text,
                @Nullable Integer count) {
            this(kind, id, x, y, width, height, score, sure, alternatives, by, text, count, false, null);
        }
    }

    record Alternative(
            String kind,
            String id
    ) {
    }

    /** The reader could not be reached or failed. */
    class Unavailable extends RuntimeException {
        public Unavailable(String message, @Nullable Throwable cause) {
            super(message, cause);
        }
    }

    /** The reader refused the picture, which it could not read. */
    class Refused extends RuntimeException {
        public Refused(String message) {
            super(message);
        }
    }
}
