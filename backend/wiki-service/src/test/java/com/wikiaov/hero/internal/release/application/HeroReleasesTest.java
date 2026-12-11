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
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ReviewReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SaveReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SourceInput;
import com.wikiaov.hero.internal.release.domain.HeroReleaseSourceKind;
import com.wikiaov.hero.internal.release.persistence.HeroReleaseRepository;
import com.wikiaov.hero.internal.release.persistence.entity.HeroRelease;
import com.wikiaov.hero.internal.release.persistence.entity.HeroReleaseSource;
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
    private static final SourceInput VIDEO = new SourceInput(HeroReleaseSourceKind.OFFICIAL_VIDEO,
            "https://www.youtube.com/watch?v=e5jwgbTtEXw", "Trailer");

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
                HeroHistoryDatePrecision.MONTH, List.of(VIDEO), null, false, null));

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
                new SaveReleaseCommand(LocalDate.parse("2026-11-26"), null, null, null, true, 4L)))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(HeroErrorCode.HERO_RELEASE_CONFLICT));
        verify(releases, never()).saveAndFlush(any());
    }

    @Test
    void aSourceThatIsNotAWebLinkIsRefused() {
        assertThatThrownBy(() -> service.save(HERO, null, "VN",
                new SaveReleaseCommand(LocalDate.parse("2023-07-19"), null,
                        List.of(new SourceInput(HeroReleaseSourceKind.PATCH_NOTE, "patch notes", null)), null, false,
                        null)))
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

    @Test
    void aReleaseSavedWithoutTheEditorsCheckWaitsForReview() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        recorded.review(true, "issuer", "owner", NOW);
        when(releases.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        var saved = service.save(HERO, SKIN, "VN", new SaveReleaseCommand(LocalDate.parse("2026-11-26"), null,
                List.of(VIDEO), null, false, 0L));

        assertThat(saved.reviewedAt()).isNull();
        assertThat(saved.sources()).singleElement()
                .isEqualTo(new HeroReleaseView.Source(HeroReleaseSourceKind.OFFICIAL_VIDEO, VIDEO.url(), "Trailer"));
    }

    @Test
    void aReviewerMarksAReleaseCheckedWithoutChangingItsDate() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        when(releases.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        var reviewed = service.review(HERO, SKIN, "VN", new ReviewReleaseCommand(true, 0L));

        assertThat(reviewed.reviewedAt()).isEqualTo(NOW);
        assertThat(reviewed.releasedOn()).isEqualTo(LocalDate.parse("2026-11-27"));
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_RELEASE_REVIEWED");
            assertThat(entry.metadata()).containsEntry("reviewed", true);
        });
    }

    @Test
    void aReviewMadeFromAnOlderReadIsRefused() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        when(releases.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        assertThatThrownBy(() -> service.review(HERO, SKIN, "VN", new ReviewReleaseCommand(true, 3L)))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(HeroErrorCode.HERO_RELEASE_CONFLICT));
        assertThat(recorded.isReviewed()).isFalse();
    }

    @Test
    void readersAreShownTheFirstSourceTheDateRestsOnNeverACrossCheck() {
        var release = HeroRelease.record(HERO, SKIN, "VN", new HeroRelease.Details(LocalDate.parse("2026-11-01"),
                HeroHistoryDatePrecision.MONTH,
                List.of(source(HeroReleaseSourceKind.CROSS_CHECK, "https://fandom.example"),
                        source(HeroReleaseSourceKind.OFFICIAL_VIDEO, VIDEO.url())),
                null), "issuer", "editor", NOW);

        assertThat(release.mainSourceUrl()).isEqualTo(VIDEO.url());
    }

    @Test
    void theHeroLibraryReadsEachHerosDateWithTheSourceItRestsOn() {
        var hero = HeroRelease.record(HERO, null, "VN", new HeroRelease.Details(LocalDate.parse("2026-04-08"),
                HeroHistoryDatePrecision.DAY,
                List.of(source(HeroReleaseSourceKind.CROSS_CHECK, "https://fandom.example"),
                        source(HeroReleaseSourceKind.PATCH_NOTE, "https://lienquan.example/patch")),
                null), "issuer", "editor", NOW);
        when(releases.findByRegionCodeAndSkinKeyIsNullOrderByHeroId("VN")).thenReturn(List.of(hero));

        var read = service.publishedHeroes("VN");

        assertThat(read.region()).isEqualTo("VN");
        assertThat(read.releases()).containsExactly(new HeroReleaseView.HeroEntry(HERO, LocalDate.parse("2026-04-08"),
                HeroHistoryDatePrecision.DAY, "https://lienquan.example/patch"));
    }

    @Test
    void theHeroLibraryRefusesAMarketThatCannotExist() {
        assertThatThrownBy(() -> service.publishedHeroes("vn; drop")).isInstanceOf(ApiException.class);
        verify(releases, never()).findByRegionCodeAndSkinKeyIsNullOrderByHeroId(any());
    }

    @Test
    void anImportedCorrectionSendsAReviewedReleaseBackToReview() {
        var recorded = release(SKIN, "2026-11-27", HeroHistoryDatePrecision.DAY);
        recorded.review(true, "issuer", "owner", NOW);
        when(releases.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));

        service.importReleases("VN", new ImportReleasesCommand(true, List.of(new ImportedRelease(HERO, SKIN,
                LocalDate.parse("2026-11-26"), HeroHistoryDatePrecision.DAY, List.of(VIDEO), null))));

        assertThat(recorded.isReviewed()).isFalse();
    }

    @Test
    void aSourceListedTwiceIsRefused() {
        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN", new SaveReleaseCommand(LocalDate.parse("2026-11-26"),
                null, List.of(VIDEO, VIDEO), null, false, null)))
                .isInstanceOf(ApiException.class);
        verify(heroes, never()).lockById(any());
    }

    private static HeroReleaseSource source(HeroReleaseSourceKind kind, String url) {
        return new HeroReleaseSource(kind, url, null);
    }

    private static HeroRelease release(String skinKey, String on, HeroHistoryDatePrecision precision) {
        return HeroRelease.record(HERO, skinKey, "VN", new HeroRelease.Details(LocalDate.parse(on), precision,
                List.of(), null), "issuer", "editor", NOW);
    }
}
