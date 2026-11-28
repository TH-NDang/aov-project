package com.wikiaov.user.internal.application.response;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The public cards of saved profiles (ADR-039), drawn on Stream member pages and beside what members write.
 *
 * @param items the cards found, in no particular order; keys without a saved profile are left out
 */
public record ProfileCards(
        List<Card> items
) {
    /**
     * @param key       the profile's public key
     * @param biography the account's own introduction, empty when it wrote none
     * @param avatarUrl a signed URL of the avatar, valid for 15 minutes, or null
     * @param coverUrl  the public URL of the chosen skin art, or null
     */
    public record Card(
            UUID key,
            String biography,
            @Nullable String avatarUrl,
            @Nullable String coverUrl
    ) {
    }
}
