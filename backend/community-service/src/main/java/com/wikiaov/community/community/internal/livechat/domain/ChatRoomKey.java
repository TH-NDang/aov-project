package com.wikiaov.community.community.internal.livechat.domain;

import java.util.Optional;
import java.util.regex.Pattern;

/**
 * A chat room: the broadcast it sits beside, named by its platform and video (ADR-046). Every place of the site that
 * shows the same stream shares the room, as the platform's own chat does.
 *
 * @param platform
 *            the platform that broadcasts; only {@code youtube} so far
 * @param videoId
 *            the broadcast's id on that platform
 */
public record ChatRoomKey(
        String platform,
        String videoId
) {
    public static final String YOUTUBE = "youtube";
    private static final Pattern YOUTUBE_ID = Pattern.compile("[A-Za-z0-9_-]{11}");

    public ChatRoomKey {
        if (!YOUTUBE.equals(platform) || videoId == null || !YOUTUBE_ID.matcher(videoId).matches()) {
            throw new IllegalArgumentException("A chat room is a YouTube video id of 11 characters.");
        }
    }

    /** The room of a broadcast, or empty when the platform or the id is not one a room can have. */
    public static Optional<ChatRoomKey> of(String platform, String videoId) {
        if (!YOUTUBE.equals(platform) || videoId == null || !YOUTUBE_ID.matcher(videoId).matches()) {
            return Optional.empty();
        }
        return Optional.of(new ChatRoomKey(platform, videoId));
    }

    /** How the database names the room. */
    public String key() {
        return platform + ":" + videoId;
    }
}
