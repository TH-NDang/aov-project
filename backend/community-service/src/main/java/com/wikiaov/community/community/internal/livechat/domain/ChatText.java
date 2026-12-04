package com.wikiaov.community.community.internal.livechat.domain;

import java.util.Optional;

/**
 * What a chat message may say (ADR-046): one line of at most {@link #MAX_LENGTH} characters, counted as people count
 * them. Line breaks and runs of spaces become one space; control and formatting characters that could hide or reorder
 * text are dropped, except the joiner that builds emoji.
 */
public final class ChatText {
    public static final int MAX_LENGTH = 200;
    private static final int ZERO_WIDTH_JOINER = 0x200D;

    private ChatText() {
    }

    /** The message as it is stored, or empty when nothing is left to say. Too long a message is refused. */
    public static Optional<String> clean(String raw) {
        if (raw == null) {
            return Optional.empty();
        }
        var text = new StringBuilder(raw.length());
        boolean space = false;
        for (int index = 0; index < raw.length();) {
            int point = raw.codePointAt(index);
            index += Character.charCount(point);
            if (Character.isWhitespace(point) || Character.isSpaceChar(point)) {
                space = text.length() > 0;
                continue;
            }
            int type = Character.getType(point);
            boolean hidden = type == Character.CONTROL || type == Character.FORMAT || type == Character.PRIVATE_USE
                    || type == Character.UNASSIGNED || type == Character.SURROGATE;
            if (hidden && point != ZERO_WIDTH_JOINER) {
                continue;
            }
            if (space) {
                text.append(' ');
                space = false;
            }
            text.appendCodePoint(point);
        }
        if (text.isEmpty()) {
            return Optional.empty();
        }
        if (text.codePointCount(0, text.length()) > MAX_LENGTH) {
            throw new IllegalArgumentException("A chat message has at most " + MAX_LENGTH + " characters.");
        }
        return Optional.of(text.toString());
    }

    /** The text compared to the writer's last messages, so one message cannot be sent again and again. */
    public static String sameness(String text) {
        return text.toLowerCase(java.util.Locale.ROOT).replaceAll("[\\p{Punct}\\s]+", "");
    }
}
