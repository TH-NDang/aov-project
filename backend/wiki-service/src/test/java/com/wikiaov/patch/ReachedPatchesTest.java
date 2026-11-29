package com.wikiaov.patch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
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
