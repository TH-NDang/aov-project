package com.wikiaov.community.tournament.internal.broadcasts.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastText.Pairing;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.junit.jupiter.api.Test;

class BroadcastTextTest {
    private static final LocalDate START = LocalDate.of(2026, 12, 3);

    @Test
    void aDayStreamTitleNamesEveryPairingInOrder() {
        assertThat(BroadcastText.titlePairings(
                "BME vs BMG | ANK vs SLX | DCG vs ONE | BRU vs SGP | SWISS STAGE | AIC 2026 (NGÀY 03/12)"))
                .containsExactly(new Pairing("BME", "BMG", null), new Pairing("ANK", "SLX", null),
                        new Pairing("DCG", "ONE", null), new Pairing("BRU", "SGP", null));
    }

    @Test
    void aLiveMarkAndWholeNamesAreRead() {
        assertThat(BroadcastText.titlePairings(
                "🔴 TRỰC TIẾP: FPT POLYTECHNIC vs TENACITY | SWISS STAGE | AIC 2026 (NGÀY 04/12)"))
                .containsExactly(new Pairing("FPT POLYTECHNIC", "TENACITY", null));
        assertThat(BroadcastText.titlePairings(
                "RELOVE DEEP CROSS GAMING VS CATHAY ONE TEAM  | SWISS STAGE | AIC 2026 (NGÀY 03/12)"))
                .containsExactly(new Pairing("RELOVE DEEP CROSS GAMING", "CATHAY ONE TEAM", null));
        assertThat(BroadcastText.titlePairings("Saigon Phantom vs V Gaming - Ván 1 - Đấu Trường Danh Vọng"))
                .containsExactly(new Pairing("Saigon Phantom", "V Gaming", null));
    }

    @Test
    void aTitleWithoutPairingsNamesNone() {
        assertThat(BroadcastText.titlePairings("TÌM LẠI ĐỈNH CAO AOG | SWISS STAGE | AIC 2026")).isEmpty();
        assertThat(BroadcastText.titlePairings("Nunu khẳng định Amily chắc chắn mạnh hơn Sinestrea!!!")).isEmpty();
    }

    @Test
    void theDescriptionOfADayGivesTheHourOfEachMatch() {
        var description = """
                BME vs BMG | ANK vs SLX | DCG vs ONE | BRU vs SGP | SWISS STAGE | AIC 2026 (NGÀY 03/12)

                ⚡ 13:00 ▶ BME vs BMG\s
                ⚡ 15:00 ▶ ANK vs SLX\s
                ⚡ 17:00 ▶ DCG vs ONE
                ⚡ 19:00 ▶ BRU vs SGP

                #AIC2026 #EPICLivesOn""";
        assertThat(BroadcastText.scheduledPairings(description)).containsExactly(
                new Pairing("BME", "BMG", LocalTime.of(13, 0)), new Pairing("ANK", "SLX", LocalTime.of(15, 0)),
                new Pairing("DCG", "ONE", LocalTime.of(17, 0)), new Pairing("BRU", "SGP", LocalTime.of(19, 0)));
    }

    @Test
    void chaptersAreNotASchedule() {
        var description = """
                0:00 Khai mạc
                15:20 BME vs BMG ván 1
                1:02:10 BME vs BMG ván 2""";
        assertThat(BroadcastText.scheduledPairings(description)).isEmpty();
    }

    @Test
    void theDayOfATitleIsReadInTheTournamentsYear() {
        assertThat(BroadcastText.day("SWISS STAGE | AIC 2026 (NGÀY 03/12)", START)).contains(START);
        assertThat(BroadcastText.day("Playoffs | AIC 2026 (03/01)", START)).contains(LocalDate.of(2027, 1, 3));
        assertThat(BroadcastText.day("Highlights AIC 2026", START)).isEmpty();
    }

    @Test
    void labelsGiveTheirDayAndSwissRecord() {
        assertThat(BroadcastText.labelDay("Lượt 2 · 1-0 · 5/12", START)).contains(LocalDate.of(2026, 12, 5));
        assertThat(BroadcastText.labelRecord("Lượt 2 · 1-0 · 5/12")).hasValueSatisfying(
                record -> assertThat(record).containsExactly(1, 0));
        assertThat(BroadcastText.labelRecord("Tứ kết nhánh thắng 1 · 17/12")).isEmpty();
        assertThat(BroadcastText.labelDay("Tứ kết nhánh thắng 1", START)).isEmpty();
    }

    @Test
    void tagsAreFoundWithoutSpacesCaseOrSigns() {
        assertThat(BroadcastText.mentions("BME vs BMG | SWISS STAGE | AIC 2026 (NGÀY 03/12)", List.of("AIC 2026")))
                .isTrue();
        assertThat(BroadcastText.mentions("#AIC2026 #EPICLivesOn", List.of("AIC 2026"))).isTrue();
        assertThat(BroadcastText.mentions("ĐTDV mùa Đông 2026", List.of("AIC 2026"))).isFalse();
    }
}
