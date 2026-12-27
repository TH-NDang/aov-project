package com.wikiaov.hero.internal.change.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.HeroChangeEntry;
import com.wikiaov.hero.HeroChangeEntry.Line;
import com.wikiaov.hero.HeroChangeEntry.LineText;
import com.wikiaov.hero.HeroChangeEntry.MechanicLine;
import com.wikiaov.hero.HeroChangeEntry.OtherLine;
import com.wikiaov.hero.HeroChangeEntry.Reason;
import com.wikiaov.hero.HeroChangeEntry.SkillLine;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.application.response.HeroChangeTextsView;
import com.wikiaov.hero.internal.change.application.HeroChangeTextsCommand.ChangeText;
import com.wikiaov.hero.internal.change.persistence.HeroChangeTextRepository;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeText;
import com.wikiaov.hero.internal.domain.HeroChanges.ChangeSource;
import com.wikiaov.hero.internal.domain.HeroChanges.Kind;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

class HeroChangeTextsTest {
    private static final Instant NOW = Instant.parse("2026-12-27T00:00:00Z");
    private static final String SUMMARY = "Giảm sát thương chiêu 1.";
    private static final String WHY = "Tướng quá mạnh đầu trận.";
    private static final String LINE = "Tầm đánh giảm nhẹ.";
    private static final String VALUE = "5m, vùng xét 6m";

    private final HeroChangeTextRepository repository = mock(HeroChangeTextRepository.class);
    private final AuditLog audit = mock(AuditLog.class);
    private final CurrentActor actors = mock(CurrentActor.class);
    private final HeroChangeTexts texts = new HeroChangeTexts(repository, audit, actors,
            Clock.fixed(NOW, ZoneOffset.UTC));

    @Test
    void aReaderGetsTheirOwnWordsAndTheLineKeepsTheRecordedOnes() {
        stored(text("zh-TW", SUMMARY, "技能1傷害降低。"), text("en-US", SUMMARY, "Less damage on ability 1."),
                text("en-US", WHY, "The hero was too strong early."), text("zh-TW", LINE, "攻擊距離略微縮短。"),
                text("zh-TW", "Chiêu 1", "技能1"), text("zh-TW", VALUE, "5公尺，判定範圍6公尺"));

        var read = texts.inLocale(List.of(entry("vi-VN", SUMMARY, new Reason(WHY, "vi-VN", 3))), "zh-TW").getFirst();

        assertThat(read.summary()).isEqualTo("技能1傷害降低。");
        assertThat(read.actualLocale()).isEqualTo("zh-TW");
        // English stands in where the reader's language has no words yet.
        assertThat(read.reason()).isEqualTo(new Reason("The hero was too strong early.", "en-US", 0));
        assertThat(read.changes()).extracting(HeroChangeTextsTest::translation).containsExactly(
                new LineText(null, null, "5公尺，判定範圍6公尺", null), new LineText("技能1", "攻擊距離略微縮短。", null, null),
                new LineText(null, "攻擊距離略微縮短。", null, null));
        assertThat(((MechanicLine) read.changes().get(1)).description()).isEqualTo(LINE);
        assertThat(((SkillLine) read.changes().getFirst()).oldValue()).isEqualTo(VALUE);
    }

    @Test
    void aSentenceWithoutATranslationStaysAsRecorded() {
        when(repository.findByLocaleInAndDigestIn(anyCollection(), anyCollection())).thenReturn(List.of());
        var entries = List.of(entry("vi-VN", SUMMARY, null));

        assertThat(texts.inLocale(entries, "th-TH")).isSameAs(entries);
    }

    @Test
    void aSummaryRecordedInTheReadersLanguageIsKept() {
        stored(text("en-US", LINE, "Slightly shorter range."));

        var read = texts.inLocale(List.of(entry("en-US", "Recorded in English.", null)), "en-US").getFirst();

        assertThat(read.summary()).isEqualTo("Recorded in English.");
        assertThat(translation(read.changes().get(2)).description()).isEqualTo("Slightly shorter range.");
    }

    @Test
    void vietnameseReadersCostNoLookup() {
        var entries = List.of(entry("vi-VN", SUMMARY, null));

        assertThat(texts.inLocale(entries, "vi-VN")).isSameAs(entries);
        verifyNoInteractions(repository);
    }

    @Test
    void writesNewWordsReplacesChangedOnesAndRemovesBlankOnes() {
        when(actors.require()).thenReturn(new Actor("issuer", "subject", ActorType.HUMAN, null, Set.of()));
        var changed = text("en-US", WHY, "Old words.");
        var gone = text("en-US", LINE, "Words to remove.");
        stored(changed, gone, text("en-US", VALUE, "5m, checked within 6m"));

        var result = texts.write("en-US", new HeroChangeTextsCommand(List.of(
                new ChangeText("  " + SUMMARY + " ", " Less damage. "), new ChangeText(WHY, "New words."),
                new ChangeText(LINE, " "), new ChangeText(VALUE, "5m, checked within 6m"),
                new ChangeText("Chưa từng dịch.", null))));

        assertThat(result).isEqualTo(new HeroChangeTextsView(2, 1, 2));
        assertThat(changed.getText()).isEqualTo("New words.");
        verify(repository).deleteAll(List.of(gone));
        verify(audit).record(any(AuditEntry.class));
    }

    @Test
    void aWriteThatChangesNothingLeavesNoTrace() {
        when(actors.require()).thenReturn(new Actor("issuer", "subject", ActorType.HUMAN, null, Set.of()));
        stored(text("en-US", LINE, "Slightly shorter range."));

        assertThat(texts.write("en-US",
                new HeroChangeTextsCommand(List.of(new ChangeText(LINE, "Slightly shorter range.")))))
                .isEqualTo(new HeroChangeTextsView(0, 0, 1));
        verify(repository, never()).flush();
        verifyNoInteractions(audit);
    }

    @Test
    void refusesVietnameseOtherLanguagesAndASentenceSentTwice() {
        var one = new HeroChangeTextsCommand(List.of(new ChangeText(LINE, "x")));

        for (String locale : List.of("vi-VN", "fr-FR", "en")) {
            assertInvalid(() -> texts.write(locale, one));
        }
        assertInvalid(() -> texts.write("en-US",
                new HeroChangeTextsCommand(List.of(new ChangeText(LINE, "x"), new ChangeText(LINE + " ", "y")))));
        verifyNoInteractions(repository, audit);
    }

    private static void assertInvalid(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.getErrorCode()).isEqualTo(HeroErrorCode.HERO_INVALID_CONTENT));
    }

    private void stored(HeroChangeText... rows) {
        when(repository.findByLocaleInAndDigestIn(anyCollection(), anyCollection())).thenAnswer(call -> {
            List<String> locales = List.copyOf(call.getArgument(0));
            List<String> digests = List.copyOf(call.getArgument(1));
            return Stream.of(rows)
                    .filter(row -> locales.contains(row.getLocale()) && digests.contains(row.getDigest())).toList();
        });
    }

    private static HeroChangeText text(String locale, String source, String words) {
        return HeroChangeText.write(locale, source, words, NOW, "issuer", "subject");
    }

    private static LineText translation(Line line) {
        return switch (line) {
            case SkillLine item -> item.translation();
            case MechanicLine item -> item.translation();
            case OtherLine item -> item.translation();
            default -> null;
        };
    }

    private static HeroChangeEntry entry(String locale, String summary, Reason reason) {
        var lines = List.<Line>of(
                new SkillLine(UUID.randomUUID(), Kind.NERF, 0, SkillLine.TYPE, "skill-1-1", "range", VALUE, "4m", null),
                new MechanicLine(UUID.randomUUID(), Kind.NERF, 1, MechanicLine.TYPE, "Chiêu 1", LINE, null, null),
                new OtherLine(UUID.randomUUID(), Kind.NERF, 2, OtherLine.TYPE, LINE, null));
        return new HeroChangeEntry(UUID.randomUUID(), null, 0, UUID.randomUUID(), "airi", UUID.randomUUID(), null, null,
                ChangeSource.PATCH_NOTES, false, locale, summary, reason, lines, null, null, null, null, null);
    }
}
