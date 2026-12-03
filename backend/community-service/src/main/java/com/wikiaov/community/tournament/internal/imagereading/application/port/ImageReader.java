package com.wikiaov.community.tournament.internal.imagereading.application.port;

import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The image reader of the match recorder (ADR-045, {@code infra/image-reader}): finds the things of a catalogue in a
 * picture, by their icons or, for arcana, by their names. Calls leave the service, so they must never run inside a
 * database transaction.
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
     *            whether to read the text of the picture for arcana names, which takes longer
     * @throws Unavailable
     *             when the reader cannot be reached or fails
     * @throws Refused
     *             when the reader cannot read the picture
     */
    Reading read(byte[] image, List<Thing> things, boolean text);

    /**
     * A thing of the catalogue. {@code kind} is {@code hero}, {@code item}, {@code enchantment}, {@code spell} or
     * {@code arcana}; the first icon is searched for everywhere, the others (a hero's skins) only confirm a find.
     */
    record Thing(
            String kind,
            String id,
            String name,
            List<String> icons
    ) {
        public Thing {
            name = name == null ? "" : name;
            icons = List.copyOf(icons);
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

    /** A thing found, its box in the picture's pixels and, read from text, the line and the count on it. */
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
            @Nullable Integer count
    ) {
        public Found {
            alternatives = List.copyOf(alternatives);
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
