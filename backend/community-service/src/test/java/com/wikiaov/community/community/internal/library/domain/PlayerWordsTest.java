package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class PlayerWordsTest {
    private static final String TITLE = "FMVP LAI BÂNG CÀN QUÉT CHUNG KẾT | GÓC NHÌN TUYỂN THỦ 6 | APL 2023";

    @Test
    void theSentencesAboutPlayAreKept() {
        assertThat(PlayerWords.of(TITLE, """
                FMVP LAI BÂNG CÀN QUÉT CHUNG KẾT

                Bâng đã có màn thể hiện vô cùng xuất sắc với Kriknak, Wonder Woman, Keera.
                🎁 FREE trang phục S+ hữu hạn Zuka - Rapper Big Panda
                Truy cập https://lienquan.garena.vn để nhận Yena
                #APL2023 #Murad
                •••••••••••••••••••••••••••••••
                Kênh chính thức của Nakroth
                """)).isEqualTo("""
                FMVP LAI BÂNG CÀN QUÉT CHUNG KẾT
                Bâng đã có màn thể hiện vô cùng xuất sắc với Kriknak, Wonder Woman, Keera.""");
    }

    @Test
    void anyOtherVideoHasNone() {
        assertThat(PlayerWords.of("Top 5 pha xử lý", "Yena cân tất")).isNull();
        assertThat(PlayerWords.of(TITLE, null)).isNull();
        assertThat(PlayerWords.of(TITLE, "#AIC2026 #POVv")).isNull();
    }

    @Test
    void theTimetableOfOtherMatchesAndTheListOfGamesAreLeftOut() {
        assertThat(PlayerWords.of("【選手視角】▎逆境看綠神！FW NAILIU 亞洲綠哥頂級操作🔥", """
                ▎逆境看綠神！FW NAILIU 亞洲綠哥頂級操作！🔥

                🌟3/6 15:00｜ONE vs. LIT
                🌟3/6 18:00｜DCG vs. BMG
                7月26號登入遊戲，直接免費領取凱恩的神聖等級造型！
                #GCS2026春 #傳說對決 #SCV #POV
                """)).isEqualTo("▎逆境看綠神！FW NAILIU 亞洲綠哥頂級操作！🔥");
        assertThat(PlayerWords.of(TITLE, "SGP gặp FPT\n0:15 Game 1: Nakroth\n013 Game 2: Yena"))
                .isEqualTo("SGP gặp FPT");
    }
}
