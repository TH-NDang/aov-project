package com.wikiaov.patch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

class ReachedPatchesTest {
    private static final Instant NOW = Instant.parse("2026-11-28T12:00:00Z");
    private static final UUID RULESET = UUID.randomUUID();
    private static final UUID OTHER_RULESET = UUID.randomUUID();
    private static final UUID FIRST = UUID.randomUUID();
    private static final UUID SECOND = UUID.randomUUID();
    private static final UUID THIRD = UUID.randomUUID();

    private final GameplayContexts contexts = mock(GameplayContexts.class);

    @Test
    void aRulesetHasReachedEveryPatchUpToTheLatestOneInEffectInAnyOfItsOpenRegions() {
        variants();
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, FIRST, 1),
                context("TH", RULESET, SECOND, 2)));

        var reached = ReachedPatches.at(contexts, NOW);

        assertThat(reached.reached(RULESET, FIRST)).isTrue();
        assertThat(reached.reached(RULESET, SECOND)).isTrue();
        assertThat(reached.reached(RULESET, THIRD)).isFalse();
        assertThat(reached.reached(RULESET, null)).isTrue();
    }

    @Test
    void aRulesetNoOpenRegionUsesHasReachedNothing() {
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, FIRST, 1)));

        var reached = ReachedPatches.at(contexts, NOW);

        assertThat(reached.reached(OTHER_RULESET, null)).isFalse();
        assertThat(reached.reached(OTHER_RULESET, FIRST)).isFalse();
    }

    @Test
    void eachPatchIsLookedUpOnce() {
        variants();
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, SECOND, 2)));
        var reached = ReachedPatches.at(contexts, NOW);

        reached.reached(RULESET, THIRD);
        reached.reached(RULESET, THIRD);

        verify(contexts, times(1)).variant(THIRD);
    }

    @Test
    void readersHaveTheLatestReachedPatchOfAnEntryAndItsLastPublicationThere() {
        variants();
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, SECOND, 2)));
        var second = revision("sword", RULESET, SECOND, 3);

        var current = ReachedPatches.at(contexts, NOW).current(List.of(revision("sword", RULESET, null, 1),
                revision("sword", RULESET, SECOND, 2), second, revision("sword", RULESET, THIRD, 4),
                // An older patch corrected after the current one was published.
                revision("sword", RULESET, FIRST, 5)));

        assertThat(current).containsExactly(second);
    }

    @Test
    void anEntryOnlyALaterPatchBringsIsAnsweredWithItsNewestRevision() {
        variants();
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, FIRST, 1)));
        var bow = revision("bow", RULESET, FIRST, 1);
        var sword = revision("sword", RULESET, THIRD, 3);

        var current = ReachedPatches.at(contexts, NOW)
                .current(List.of(sword, revision("sword", RULESET, SECOND, 2), bow));

        assertThat(current).containsExactly(bow, sword);
    }

    @Test
    void anOpenRulesetComesBeforeOneNoRegionUsesAndThenTheLastPublicationWins() {
        variants();
        when(contexts.active(NOW)).thenReturn(List.of(context("VN", RULESET, FIRST, 1)));
        var played = revision("sword", RULESET, FIRST, 1);
        var retired = revision("bow", OTHER_RULESET, null, 2);

        var current = ReachedPatches.at(contexts, NOW).current(List.of(played,
                revision("sword", OTHER_RULESET, null, 3), revision("bow", UUID.randomUUID(), null, 1), retired));

        assertThat(current).containsExactly(retired, played);
    }

    /** A published revision of the entry {@code code}, later in time the higher its sequence is. */
    private static PublishedRevision revision(String code, UUID ruleset, @Nullable UUID variant, long sequence) {
        var revision = mock(PublishedRevision.class);
        when(revision.getOwnerId()).thenReturn(UUID.nameUUIDFromBytes(code.getBytes(StandardCharsets.UTF_8)));
        when(revision.getCode()).thenReturn(code);
        when(revision.getRulesetId()).thenReturn(ruleset);
        when(revision.getEffectiveFromPatchVariantId()).thenReturn(variant);
        when(revision.getPublishedAt()).thenReturn(NOW.plusSeconds(sequence));
        when(revision.getPublicationSequence()).thenReturn(sequence);
        return revision;
    }

    private void variants() {
        long ordinal = 1;
        for (UUID variant : List.of(FIRST, SECOND, THIRD)) {
            when(contexts.variant(variant))
                    .thenReturn(new PatchVariantReference(variant, UUID.randomUUID(), RULESET, null, ordinal++, true));
        }
    }

    private static GameplayContext context(String region, UUID ruleset, UUID variant, long ordinal) {
        return new GameplayContext(UUID.randomUUID(), region, ruleset, "standard", UUID.randomUUID(), "patch", variant,
                ordinal, NOW);
    }
}
