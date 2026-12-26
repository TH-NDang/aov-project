package com.wikiaov.patch.internal.context.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.internal.application.response.RegionView;
import com.wikiaov.patch.internal.authoring.persistence.GamePatchRepository;
import com.wikiaov.patch.internal.authoring.persistence.PatchVariantRepository;
import com.wikiaov.patch.internal.authoring.persistence.entity.GamePatch;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.domain.PatchStatus;
import com.wikiaov.patch.internal.ruleset.application.Regions;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class TestServerVariantsTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 21);

    private final PatchVariantRepository variants = mock(PatchVariantRepository.class);
    private final GamePatchRepository patches = mock(GamePatchRepository.class);
    private final Regions regions = mock(Regions.class);
    private final TestServerVariants testServer = new TestServerVariants(variants, patches, regions);
    /** Already the 21st in Vietnam while it is still the 20th in UTC. */
    private final Instant now = Instant.parse("2026-12-20T18:00:00Z");
    private final GameplayContext current = new GameplayContext(UUID.randomUUID(), "VN", UUID.randomUUID(),
            "aov-standard", UUID.randomUUID(), "2026-12-01", UUID.randomUUID(), 5, now.minusSeconds(60));

    @BeforeEach
    void market() {
        var market = mock(RegionView.class);
        when(market.timeZone()).thenReturn("Asia/Ho_Chi_Minh");
        when(regions.select("VN")).thenReturn(market);
    }

    @Test
    void listsWhatTheMarketHasNotReachedNewestFirst() {
        var next = variant(current.rulesetId(), 6, TODAY, PatchStatus.DRAFT);
        var later = variant(current.rulesetId(), 7, TODAY.minusDays(3), PatchStatus.PUBLISHED);
        var reached = variant(current.rulesetId(), 5, TODAY.minusDays(30), PatchStatus.PUBLISHED);
        reached.setOutAt(now.minusSeconds(60));
        when(variants.findByTestOpenedOnIsNotNull()).thenReturn(List.of(next, reached, later));

        assertThat(testServer.ahead(current, now)).extracting(entry -> entry.variant().getId())
                .containsExactly(later.getId(), next.getId());
    }

    @Test
    void keepsABuildListedWhenAnOfficialPatchRecordedAfterItComesOut() {
        var build = variant(current.rulesetId(), 4, TODAY.minusDays(3), PatchStatus.PUBLISHED);
        when(variants.findByTestOpenedOnIsNotNull()).thenReturn(List.of(build));

        assertThat(testServer.ahead(current, now)).extracting(entry -> entry.variant().getId())
                .containsExactly(build.getId());

        build.setOutAt(now);
        assertThat(testServer.ahead(current, now)).isEmpty();
    }

    @Test
    void leavesOutADayToComeAnotherRulesetAndAnArchivedPatch() {
        var tomorrow = variant(current.rulesetId(), 6, TODAY.plusDays(1), PatchStatus.PUBLISHED);
        var elsewhere = variant(UUID.randomUUID(), 6, TODAY, PatchStatus.PUBLISHED);
        var archived = variant(current.rulesetId(), 6, TODAY, PatchStatus.ARCHIVED);
        when(variants.findByTestOpenedOnIsNotNull()).thenReturn(List.of(tomorrow, elsewhere, archived));

        assertThat(testServer.ahead(current, now)).isEmpty();
    }

    private PatchVariant variant(UUID rulesetId, long ordinal, LocalDate openedOn, PatchStatus status) {
        var patch = new GamePatch();
        patch.setId(UUID.randomUUID());
        patch.setStatus(status);
        when(patches.findById(patch.getId())).thenReturn(Optional.of(patch));
        var variant = new PatchVariant();
        variant.setId(UUID.randomUUID());
        variant.setPatchId(patch.getId());
        variant.setRulesetId(rulesetId);
        variant.setRulesetOrdinal(ordinal);
        variant.setTestOpenedOn(openedOn);
        return variant;
    }
}
