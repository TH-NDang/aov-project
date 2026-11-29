package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageViews.Liking;
import com.wikiaov.community.community.internal.domain.Reaction;
import com.wikiaov.community.community.internal.social.persistence.ReactionCount;
import com.wikiaov.community.community.internal.social.persistence.ReaderReaction;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * The reactions of a set of posts or comments, read in two batch queries: how many of each kind every one has, and
 * which one the reader gave. Kinds nobody gave are left out of a count.
 */
record ReactionTally(
        Map<UUID, Map<Reaction, Long>> counts,
        Map<UUID, Reaction> mine
) {

    static ReactionTally of(List<ReactionCount> counts, List<ReaderReaction> mine) {
        var grouped = new HashMap<UUID, Map<Reaction, Long>>();
        counts.forEach(row -> grouped.computeIfAbsent(row.getTarget(), target -> new EnumMap<>(Reaction.class))
                .put(row.getReaction(), row.getCount()));

        var given = new HashMap<UUID, Reaction>();
        mine.forEach(row -> given.put(row.getTarget(), row.getReaction()));

        return new ReactionTally(grouped, given);
    }

    static ReactionTally empty() {
        return new ReactionTally(Map.of(), Map.of());
    }

    Map<Reaction, Long> countsOf(UUID target) {
        return counts.getOrDefault(target, Map.of());
    }

    long total(UUID target) {
        return countsOf(target).values().stream().mapToLong(Long::longValue).sum();
    }

    @Nullable
    Reaction mineOf(UUID target) {
        return mine.get(target);
    }

    Liking liking(UUID target) {
        var reaction = mineOf(target);
        return new Liking(reaction != null, total(target), reaction, countsOf(target));
    }
}
