package com.wikiaov.hero.internal.skinfeature.application;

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
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.ImportFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.ImportedFeatures;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.LineInput;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.SaveFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.domain.SkinFeatureKind;
import com.wikiaov.hero.internal.skinfeature.persistence.SkinFeatureListRepository;
import com.wikiaov.hero.internal.skinfeature.persistence.entity.SkinFeatureLine;
import com.wikiaov.hero.internal.skinfeature.persistence.entity.SkinFeatureList;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SkinFeaturesTest {
    private static final UUID HERO = UUID.randomUUID();
    private static final String SKIN = "valhein-thu-nguyen-ve-than-1";
    private static final Instant NOW = Instant.parse("2026-12-19T15:00:00Z");
    private static final Actor EDITOR = new Actor("issuer", "editor", ActorType.HUMAN, null, Set.of("hero:write"));
    private static final List<LineInput> PANEL = List.of(
            new LineInput(SkinFeatureKind.WINGS, " Độc tôn siêu VIP:   Thay đổi hình ảnh rồng Tiểu lam ", null),
            new LineInput(SkinFeatureKind.LOOK, "Chủ nhiệm giáo vụ tiêu sái kiên cường", null),
            new LineInput(null, "Trang phục Quán quân 2019", null));

    private final SkinFeatureListRepository lists = mock(SkinFeatureListRepository.class);
    private final HeroIdentityRepository heroes = mock(HeroIdentityRepository.class);
    private final SkinIdentityRepository skins = mock(SkinIdentityRepository.class);
    private final HeroQueries queries = mock(HeroQueries.class);
    private final CurrentActor actors = mock(CurrentActor.class);
    private final List<AuditEntry> audited = new ArrayList<>();
    private final SkinFeatures service = new SkinFeatures(lists, heroes, skins, queries, actors, audited::add,
            Clock.fixed(NOW, ZoneOffset.UTC));

    SkinFeaturesTest() {
        when(actors.require()).thenReturn(EDITOR);
        when(heroes.lockById(HERO)).thenReturn(Optional.of(new HeroIdentity()));
        when(heroes.existsById(HERO)).thenReturn(true);
        when(skins.existsById(new SkinIdentityRow.Key(HERO, SKIN))).thenReturn(true);
        when(skins.findAllById(anyList())).thenReturn(List.of(new SkinIdentityRow(HERO, SKIN, NOW)));
        when(lists.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void aFirstListKeepsTheGamesOrderWithTidiedWordsAndHeadingsWithoutAGlyph() {
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.empty());

        var saved = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(PANEL, null, null));

        assertThat(saved.lines()).containsExactly(
                new SkinFeatureView.Line(SkinFeatureKind.WINGS, "Độc tôn siêu VIP: Thay đổi hình ảnh rồng Tiểu lam",
                        null),
                new SkinFeatureView.Line(SkinFeatureKind.LOOK, "Chủ nhiệm giáo vụ tiêu sái kiên cường", null),
                new SkinFeatureView.Line(null, "Trang phục Quán quân 2019", null));
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_SKIN_FEATURES_SAVED");
            assertThat(entry.metadata()).containsEntry("region", "VN").containsEntry("skinKey", SKIN)
                    .containsEntry("lines", 3);
        });
    }

    @Test
    void aSkinTheGameShowsWithoutAPanelIsRecordedWithNoLines() {
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.empty());

        var saved = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(List.of(), null, null));

        assertThat(saved.lines()).isEmpty();
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_SKIN_FEATURES_SAVED");
            assertThat(entry.metadata()).containsEntry("skinKey", SKIN).containsEntry("lines", 0);
        });
    }

    @Test
    void anImportRecordsASkinWithoutAPanelOnce() {
        var rows = List.of(new ImportedFeatures(HERO, SKIN, List.of(), null));
        when(lists.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(), List.of(list(List.of())));

        var first = service.importFeatures("VN", new ImportFeaturesCommand(false, rows));
        var again = service.importFeatures("VN", new ImportFeaturesCommand(false, rows));

        assertThat(first).isEqualTo(new SkinFeatureView.ImportResult(1, 0, 0, 0));
        assertThat(again).isEqualTo(new SkinFeatureView.ImportResult(0, 0, 1, 0));
    }

    @Test
    void readersCanTellASkinWithoutAPanelFromOneNotRecordedYet() {
        when(lists.findByHeroIdAndRegionCodeOrderBySkinKey(HERO, "VN")).thenReturn(List.of(list(List.of())));
        when(queries.currentRevisionIds(Set.of(HERO), NOW)).thenReturn(Set.of(UUID.randomUUID()));

        var published = service.published(HERO, "VN");

        assertThat(published.skins()).containsExactly(new SkinFeatureView.PublicSkin(SKIN, List.of(), false));
    }

    @Test
    void aSkinMarkedAlmostNoneKeepsItsLinesForReadersToTellApart() {
        var recorded = list(List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Bảo Bình trí tuệ", null)));
        when(lists.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));
        when(lists.findByHeroIdAndRegionCodeOrderBySkinKey(HERO, "VN")).thenReturn(List.of(recorded));
        when(queries.currentRevisionIds(Set.of(HERO), NOW)).thenReturn(Set.of(UUID.randomUUID()));
        var rows = List.of(new ImportedFeatures(HERO, SKIN,
                List.of(new LineInput(SkinFeatureKind.LOOK, "Bảo Bình trí tuệ", null)), true));

        var marked = service.importFeatures("VN", new ImportFeaturesCommand(true, rows));
        var again = service.importFeatures("VN", new ImportFeaturesCommand(true, rows));

        assertThat(marked).isEqualTo(new SkinFeatureView.ImportResult(0, 1, 0, 0));
        assertThat(again).isEqualTo(new SkinFeatureView.ImportResult(0, 0, 1, 0));
        assertThat(service.published(HERO, "VN").skins()).containsExactly(new SkinFeatureView.PublicSkin(SKIN,
                List.of(new SkinFeatureView.Line(SkinFeatureKind.LOOK, "Bảo Bình trí tuệ", null)), true));
    }

    @Test
    void aSaveThatDoesNotMentionTheMarkKeepsIt() {
        var recorded = SkinFeatureList.record(HERO, SKIN, "VN",
                List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Bảo Bình trí tuệ", null)), true, "issuer", "editor",
                NOW);
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        var corrected = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(PANEL, null, 0L));
        var cleared = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(PANEL, false, 0L));

        assertThat(corrected.almostNone()).isTrue();
        assertThat(cleared.almostNone()).isFalse();
    }

    @Test
    void aSkinWithoutLinesIsNeverAlmostNone() {
        var recorded = SkinFeatureList.record(HERO, SKIN, "VN",
                List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Bảo Bình trí tuệ", null)), true, "issuer", "editor",
                NOW);
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(List.of(), true, 0L)))
                .isInstanceOf(ApiException.class);
        var emptied = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(List.of(), null, 0L));

        assertThat(emptied.almostNone()).isFalse();
    }

    @Test
    void aCorrectionMadeFromAnOlderReadIsRefused() {
        var recorded = list(List.of(new SkinFeatureLine(SkinFeatureKind.SKILL, "Hiệu ứng chiêu hoa lệ rực rỡ", null)));
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.of(recorded));

        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(PANEL, null, 3L)))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(HeroErrorCode.HERO_SKIN_FEATURES_CONFLICT));
        verify(lists, never()).saveAndFlush(any());
    }

    @Test
    void aSaveForASkinTheHeroDoesNotHaveIsRefused() {
        assertThatThrownBy(
                () -> service.save(HERO, "someone-elses-skin", "VN", new SaveFeaturesCommand(PANEL, null, null)))
                .isInstanceOfSatisfying(ApiException.class,
                        error -> assertThat(error.getErrorCode()).isEqualTo(HeroErrorCode.HERO_SKIN_NOT_FOUND));
    }

    @Test
    void aLineTheWikiTranslatedKeepsTheGamesWordsForReaders() {
        when(lists.findByHeroIdAndSkinKeyAndRegionCode(HERO, SKIN, "VN")).thenReturn(Optional.empty());
        var input = List.of(new LineInput(SkinFeatureKind.LOOK, "Kỵ sĩ chính nghĩa kiên định", " 堅定正義的騎士 "),
                new LineInput(SkinFeatureKind.SKILL, "Hiệu ứng chiêu thức hoa lệ", "  "));

        var saved = service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(input, null, null));

        assertThat(saved.lines()).containsExactly(
                new SkinFeatureView.Line(SkinFeatureKind.LOOK, "Kỵ sĩ chính nghĩa kiên định", "堅定正義的騎士"),
                new SkinFeatureView.Line(SkinFeatureKind.SKILL, "Hiệu ứng chiêu thức hoa lệ", null));
    }

    @Test
    void anImportThatOnlyAddsTheGamesWordsOfALineRewritesTheList() {
        var recorded = list(List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Kỵ sĩ chính nghĩa kiên định", null)));
        when(lists.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));
        var rows = List.of(new ImportedFeatures(HERO, SKIN,
                List.of(new LineInput(SkinFeatureKind.LOOK, "Kỵ sĩ chính nghĩa kiên định", "堅定正義的騎士")), null));

        var marked = service.importFeatures("VN", new ImportFeaturesCommand(true, rows));
        var again = service.importFeatures("VN", new ImportFeaturesCommand(true, rows));

        assertThat(marked).isEqualTo(new SkinFeatureView.ImportResult(0, 1, 0, 0));
        assertThat(again).isEqualTo(new SkinFeatureView.ImportResult(0, 0, 1, 0));
    }

    @Test
    void aBlankOrOverlongLineIsRefusedBeforeAnythingIsLocked() {
        var blank = List.of(new LineInput(SkinFeatureKind.SOUND, "   ", null));
        var tooMany = Collections.nCopies(SkinFeatures.MAX_LINES + 1,
                new LineInput(SkinFeatureKind.SOUND, "Âm hiệu", null));

        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(blank, null, null)))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> service.save(HERO, SKIN, "VN", new SaveFeaturesCommand(tooMany, null, null)))
                .isInstanceOf(ApiException.class);
        verify(heroes, never()).lockById(any());
    }

    @Test
    void anImportKeepsWhatWasRecordedUnlessAskedToReplaceIt() {
        var recorded = list(List.of(new SkinFeatureLine(SkinFeatureKind.SKILL, "Hiệu ứng chiêu hoa lệ rực rỡ", null)));
        when(lists.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));
        var rows = List.of(new ImportedFeatures(HERO, SKIN, PANEL, null));

        var kept = service.importFeatures("VN", new ImportFeaturesCommand(false, rows));
        var replaced = service.importFeatures("VN", new ImportFeaturesCommand(true, rows));

        assertThat(kept).isEqualTo(new SkinFeatureView.ImportResult(0, 0, 0, 1));
        assertThat(replaced).isEqualTo(new SkinFeatureView.ImportResult(0, 1, 0, 0));
        assertThat(recorded.getLines()).hasSize(3);
        assertThat(audited).singleElement().satisfies(entry -> {
            assertThat(entry.action()).isEqualTo("HERO_SKIN_FEATURES_IMPORTED");
            assertThat(entry.metadata()).containsEntry("skins", 1);
        });
    }

    @Test
    void anImportThatSaysWhatIsRecordedChangesNothing() {
        var recorded = list(
                List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Chủ nhiệm giáo vụ tiêu sái kiên cường", null)));
        when(lists.findByHeroIdInAndRegionCode(List.of(HERO), "VN")).thenReturn(List.of(recorded));

        var same = service.importFeatures("VN", new ImportFeaturesCommand(true, List.of(new ImportedFeatures(HERO,
                SKIN, List.of(new LineInput(SkinFeatureKind.LOOK, "Chủ nhiệm giáo vụ tiêu sái kiên cường", null)),
                null))));

        assertThat(same).isEqualTo(new SkinFeatureView.ImportResult(0, 0, 1, 0));
        assertThat(audited).isEmpty();
    }

    @Test
    void anImportNamingTheSameSkinTwiceIsRefused() {
        var row = new ImportedFeatures(HERO, SKIN, PANEL, null);

        assertThatThrownBy(() -> service.importFeatures("VN", new ImportFeaturesCommand(false, List.of(row, row))))
                .isInstanceOf(ApiException.class);
        verify(heroes, never()).lockById(any());
    }

    @Test
    void readersSeeEachSkinsLinesInTheGamesOrder() {
        var recorded = list(
                List.of(new SkinFeatureLine(SkinFeatureKind.LOOK, "Chủ nhiệm giáo vụ tiêu sái kiên cường", null),
                        new SkinFeatureLine(SkinFeatureKind.FRAME, "Viền siêu VIP độc tôn", null)));
        when(lists.findByHeroIdAndRegionCodeOrderBySkinKey(HERO, "VN")).thenReturn(List.of(recorded));
        when(queries.currentRevisionIds(Set.of(HERO), NOW)).thenReturn(Set.of(UUID.randomUUID()));

        var published = service.published(HERO, "VN");

        assertThat(published.skins()).singleElement().satisfies(skin -> {
            assertThat(skin.skinKey()).isEqualTo(SKIN);
            assertThat(skin.lines()).extracting(SkinFeatureView.Line::kind)
                    .containsExactly(SkinFeatureKind.LOOK, SkinFeatureKind.FRAME);
        });
    }

    @Test
    void readersCannotOpenTheLinesOfAnUnpublishedHero() {
        when(queries.currentRevisionIds(Set.of(HERO), NOW)).thenReturn(Set.of());

        assertThatThrownBy(() -> service.published(HERO, "VN")).isInstanceOf(ApiException.class)
                .extracting(error -> ((ApiException) error).getErrorCode()).isEqualTo(HeroErrorCode.HERO_NOT_FOUND);
        verify(lists, never()).findByHeroIdAndRegionCodeOrderBySkinKey(any(), any());
    }

    private static SkinFeatureList list(List<SkinFeatureLine> lines) {
        return SkinFeatureList.record(HERO, SKIN, "VN", lines, false, "issuer", "editor", NOW);
    }
}
