package com.wikiaov.hero.internal.release.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportReleasesCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportedRelease;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SaveReleaseCommand;
import com.wikiaov.hero.internal.release.persistence.HeroReleaseRepository;
import com.wikiaov.hero.internal.release.persistence.entity.HeroRelease;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroReleasesTest {
    private static final UUID HERO = UUID.randomUUID();
    private static final String SKIN = "valhein-chien-than-am-thuc-1";
    private static final Instant NOW = Instant.parse("2026-12-09T23:00:00Z");
    private static final Actor EDITOR = new Actor("issuer", "editor", ActorType.HUMAN, null, Set.of("hero:write"));

    private final HeroReleaseRepository releases = mock(HeroReleaseRepository.class);
    private final HeroIdentityRepository heroes = mock(HeroIdentityRepository.class);
    private final SkinIdentityRepository skins = mock(SkinIdentityRepository.class);
    private final CurrentActor actors = mock(CurrentActor.class);
    private final List<AuditEntry> audited = new ArrayList<>();
    private final HeroReleases service = new HeroReleases(releases, heroes, skins, actors, audited::add,
            Clock.fixed(NOW, ZoneOffset.UTC));

    HeroReleasesTest() {
        when(actors.require()).thenReturn(EDITOR);
        when(heroes.lockById(HERO)).thenReturn(Optional.of(new HeroIdentity()));
        when(skins.existsById(new SkinIdentityRow.Key(HERO, SKIN))).thenReturn(true);
        when(skins.findAllById(anyList())).thenReturn(List.of(new SkinIdentityRow(HERO, SKIN, NOW)));
        when(releases.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void aSkinKnownOnlyToTheMonthIsStoredOnTheMonthsFirstDay() {
        when(releases.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.empty());

        var saved = service.save(HERO, SKIN, "VN", new SaveReleaseCommand(LocalDate.parse("2026-11-27"),
                HeroHistoryDatePrecision.MONTH, "https://www.youtube.com/watch?v=e5jwgbTtEXw", null, null));

        assertThat(saved.releasedOn()).isEqualTo(LocalDate.parse("2026-11-01"));
        assertThat(saved.datePrecision()).isEqualTo(HeroHistoryDatePrecision.MONTH);
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_RELEASE_SAVED");
            assertThat(entry.metadata()).containsEntry("region", "VN").containsEntry("skinKey", SKIN);
        });
    }

    @Test
    void aCorrectionMadeFromAnOlderReadIsRefused() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        when(releases.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN",
                new SaveReleaseCommand(LocalDate.parse("2026-11-26"), null, null, null, 4L)))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(HeroErrorCode.HERO_RELEASE_CONFLICT));
        verify(releases, never()).saveAndFlush(any());
    }

    @Test
    void aSourceThatIsNotAWebLinkIsRefused() {
        assertThatThrownBy(() -> service.save(HERO, null, "VN",
                new SaveReleaseCommand(LocalDate.parse("2023-07-19"), null, "patch notes", null, null)))
                .isInstanceOf(ApiException.class);
        verify(heroes, never()).lockById(any());
    }

    @Test
    void anImportKeepsWhatWasRecordedUnlessAskedToReplaceIt() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        when(releases.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));
        var rows = List.of(new ImportedRelease(HERO, null, LocalDate.parse("2016-11-25"), null, null, null),
                new ImportedRelease(HERO, SKIN, LocalDate.parse("2026-11-01"), HeroHistoryDatePrecision.MONTH, null,
                        null));

        var kept = service.importReleases("VN", new ImportReleasesCommand(false, rows));

        assertThat(kept).isEqualTo(new HeroReleaseView.ImportResult(1, 0, 0, 1));
        assertThat(recorded.getReleasedOn()).isEqualTo(LocalDate.parse("2026-11-27"));
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_RELEASES_IMPORTED");
            assertThat(entry.metadata()).containsEntry("releases", 1);
        });
    }

    @Test
    void anImportAskedToReplaceCorrectsWhatWasRecorded() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        when(releases.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));

        var replaced = service.importReleases("VN", new ImportReleasesCommand(true, List.of(new ImportedRelease(HERO,
                SKIN, LocalDate.parse("2026-11-26"), HeroHistoryDatePrecision.DAY, null, null))));

        assertThat(replaced).isEqualTo(new HeroReleaseView.ImportResult(0, 1, 0, 0));
        assertThat(recorded.getReleasedOn()).isEqualTo(LocalDate.parse("2026-11-26"));
    }

    @Test
    void anImportNamingTheSameSkinTwiceIsRefused() {
        var row = new ImportedRelease(HERO, SKIN, LocalDate.parse("2026-11-26"), null, null, null);

        assertThatThrownBy(() -> service.importReleases("VN", new ImportReleasesCommand(false, List.of(row, row))))
                .isInstanceOf(ApiException.class);
        verify(heroes, never()).lockById(any());
    }

    private static HeroRelease release(String skinKey, String on, HeroHistoryDatePrecision precision) {
        return HeroRelease.record(HERO, skinKey, "VN", new HeroRelease.Details(LocalDate.parse(on), precision, null,
                null), "issuer", "editor", NOW);
    }
}
