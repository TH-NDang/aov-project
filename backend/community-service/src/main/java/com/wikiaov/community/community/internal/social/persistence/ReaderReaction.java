package com.wikiaov.community.community.internal.social.persistence;

import com.wikiaov.community.community.internal.domain.Reaction;
import java.util.UUID;

/** The reaction one reader gave to a post or a comment ({@code target}). */
public interface ReaderReaction {
    UUID getTarget();

    Reaction getReaction();
}
