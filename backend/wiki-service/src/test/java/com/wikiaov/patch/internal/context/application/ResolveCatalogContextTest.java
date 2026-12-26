package com.wikiaov.patch.internal.context.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.patch.internal.application.PatchErrorCode;
import com.wikiaov.patch.internal.authoring.persistence.PatchVariantRepository;
import com.wikiaov.patch.internal.authoring.persistence.entity.GamePatch;
import com.wikiaov.patch.internal.authoring.persistence.entity.PatchVariant;
import com.wikiaov.patch.internal.context.application.TestServerVariants.TestServerVariant;
import com.wikiaov.patch.internal.context.persistence.GameplayContextRepository;
import com.wikiaov.patch.internal.context.persistence.GameplayContextRepository.CatalogPatch;
import com.wikiaov.patch.internal.domain.PatchLifecycleState;
import com.wikiaov.patch.internal.ruleset.persistence.GameplayRulesetRepository;
import com.wikiaov.patch.internal.ruleset.persistence.RegionRepository;
import com.wikiaov.patch.internal.ruleset.persistence.entity.Region;
import com.wikiaov.patch.internal.season.persistence.RankedSeasonRepository;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;

class ResolveCatalogContextTest {
    private final Instant now = Instant.parse("2026-10-26T00:00:00Z");
    private final GameplayContextRepository repository = mock(GameplayContextRepository.class);
    private final RegionRepository regions = mock(RegionRepository.class);
    private final PatchVariantRepository variants = mock(PatchVariantRepository.class);
    private final RankedSeasonRepository seasons = mock(RankedSeasonRepository.class);
    private final GameplayRulesetRepository rulesets = mock(GameplayRulesetRepository.class);
    private final TestServerVariants testServer = mock(TestServerVariants.class);
    private final ResolveGameplayContext resolver = new ResolveGameplayContext(repository, regions, variants, seasons,
            rulesets, testServer, Clock.fixed(now, ZoneOffset.UTC));
    private final GameplayContext current = new GameplayContext(UUID.randomUUID(), "VN", UUID.randomUUID(),
            "aov-standard", UUID.randomUUID(), "2026-10-15", UUID.randomUUID(), 3, now.minusSeconds(60));

    @BeforeEach
    void verifiedMarket() {
        when(regions.findByCodeAndLifecycleState("VN", PatchLifecycleState.ACTIVE))
                .thenReturn(Optional.of(mock(Region.class)));
        when(repository.effective("VN", now, PageRequest.of(0, 1))).thenReturn(List.of(current));
    }

    @Test
    void absentScopeKeepsTheExistingVerifiedContextWithoutReadingHistoricalChoices() {
        assertThat(resolver.resolveCatalog("VN", now, null, null)).isSameAs(current);

        verify(repository, never()).catalogPatches(any(), any(), anyLong(), any(), any(), any());
        verify(repository, never()).catalogDates(any(), any(), any());
    }

    @Test
    void selectsAnUndatedHistoricalPatchWithinTheCurrentRulesetWithoutInventingAnEffectiveTime() {
        UUID season = UUID.randomUUID();
        UUID variant = UUID.randomUUID();
        var selected = choice(variant, 1, "s3-observed");
        when(repository.catalogPatches(current.rulesetId(), now, 3, season, variant, PageRequest.of(0, 1)))
                .thenReturn(List.of(selected));

        var result = resolver.resolveCatalog("VN", now, season, variant);

        assertThat(result.rulesetId()).isEqualTo(current.rulesetId());
        assertThat(result.regionId()).isEqualTo(current.regionId());
        assertThat(result.patchVariantId()).isEqualTo(variant);
        assertThat(result.patchCode()).isEqualTo("s3-observed");
        assertThat(result.rulesetOrdinal()).isEqualTo(1);
        assertThat(result.effectiveAt()).isNull();
        verify(repository).catalogDates(current.regionId(), List.of(variant), now);
    }

    @Test
    void seasonSelectionUsesTheHighestEligibleProjectionAndKeepsCurrentReleasePrecision() {
        UUID season = UUID.randomUUID();
        var selected = choice(current.patchVariantId(), 3, current.patchCode());
        when(repository.catalogPatches(current.rulesetId(), now, 3, season, null, PageRequest.of(0, 1)))
                .thenReturn(List.of(selected));

        assertThat(resolver.resolveCatalog("VN", now, season, null)).isSameAs(current);
        verify(repository, never()).catalogDates(any(), any(), any());
    }

    @Test
    void anUnavailableOrMismatchedScopeFailsInsteadOfFallingBackToCurrentData() {
        UUID season = UUID.randomUUID();
        UUID variant = UUID.randomUUID();

        assertThatThrownBy(() -> resolver.resolveCatalog("VN", now, season, variant))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(PatchErrorCode.PATCH_NOT_FOUND));
        verify(repository).catalogPatches(current.rulesetId(), now, 3, season, variant, PageRequest.of(0, 1));
        verifyNoInteractions(variants, seasons, rulesets);
    }

    @Test
    void aPatchOnTheTestServerIsReadAheadOfTheMarketWhenItIsAskedForByName() {
        UUID season = UUID.randomUUID();
        var next = onTestServer("next-test", 4, season);
        when(testServer.ahead(current, now)).thenReturn(List.of(next));

        var result = resolver.resolveCatalog("VN", now, null, next.variant().getId());

        assertThat(result.patchVariantId()).isEqualTo(next.variant().getId());
        assertThat(result.patchId()).isEqualTo(next.patch().getId());
        assertThat(result.patchCode()).isEqualTo("next-test");
        assertThat(result.rulesetId()).isEqualTo(current.rulesetId());
        assertThat(result.rulesetOrdinal()).isEqualTo(next.variant().readingOrdinal(now));
        assertThat(result.effectiveAt()).isNull();
        assertThat(resolver.resolveCatalog("VN", now, season, next.variant().getId())).isEqualTo(result);
    }

    @Test
    void otherModulesReadATestBuildAfterThePatchesThatAreOutWhateverItsStoredPlace() {
        var build = onTestServer("next-test", 4, null).variant();
        build.setRulesetId(current.rulesetId());
        var hotfix = new PatchVariant();
        hotfix.setId(UUID.randomUUID());
        hotfix.setRulesetId(current.rulesetId());
        hotfix.setRulesetOrdinal(5);
        when(variants.findById(build.getId())).thenReturn(Optional.of(build));
        when(variants.findByRulesetId(current.rulesetId())).thenReturn(List.of(build, hotfix));

        assertThat(resolver.variant(build.getId()).rulesetOrdinal()).isGreaterThan(5);
        assertThat(resolver.rulesetVariants(current.rulesetId())).extracting(PatchVariantReference::rulesetOrdinal)
                .containsExactly(resolver.variant(build.getId()).rulesetOrdinal(), 5L);

        build.setOutAt(now);
        assertThat(resolver.variant(build.getId()).rulesetOrdinal()).isEqualTo(4);
    }

    @Test
    void theSeasonOfAPatchOnTheTestServerDoesNotOpenIt() {
        UUID season = UUID.randomUUID();
        var next = onTestServer("next-test", 4, season);
        when(testServer.ahead(current, now)).thenReturn(List.of(next));

        assertNotFound(season, null);
        assertNotFound(UUID.randomUUID(), next.variant().getId());
    }

    private void assertNotFound(UUID season, UUID variant) {
        assertThatThrownBy(() -> resolver.resolveCatalog("VN", now, season, variant))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(PatchErrorCode.PATCH_NOT_FOUND));
    }

    private TestServerVariant onTestServer(String code, long ordinal, UUID season) {
        var patch = new GamePatch();
        patch.setId(UUID.randomUUID());
        patch.setCode(code);
        var variant = new PatchVariant();
        variant.setId(UUID.randomUUID());
        variant.setPatchId(patch.getId());
        variant.setSeasonId(season);
        variant.setRulesetOrdinal(ordinal);
        variant.setTestOpenedOn(LocalDate.of(2026, 10, 20));
        return new TestServerVariant(patch, variant);
    }

    private CatalogPatch choice(UUID id, long ordinal, String code) {
        var row = mock(CatalogPatch.class);
        when(row.getId()).thenReturn(id);
        when(row.getPatchId()).thenReturn(UUID.randomUUID());
        when(row.getCode()).thenReturn(code);
        when(row.getOrdinal()).thenReturn(ordinal);
        return row;
    }
}
