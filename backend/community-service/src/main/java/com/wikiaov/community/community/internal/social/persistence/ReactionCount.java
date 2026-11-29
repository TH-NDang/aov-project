package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.Reaction;
import java.util.UUID;

/** How many readers gave one reaction to a post or a comment ({@code target}). */
public interface ReactionCount {
    UUID getTarget();

    Reaction getReaction();

    long getCount();
}
