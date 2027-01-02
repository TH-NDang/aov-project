package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GameListTest {
    @Test
    void theGamesAreReadWithTheirTimesAndTheIntroIsLeftOut() {
        var games = GameList.of("""
                👀 VIT MỘT ĐẤM LỤM 3 | GÓC NHÌN TUYỂN THỦ #1 - AIC 2026

                0:00 Highlight Intro
                0:15 Game 1: Yena
                1:29 Game 2: Marja
                1:02:47 Game 3: Qi
                #AIC2026 #POVh
                """);

        assertThat(games).containsExactly(new VideoGame(1, 15, "Yena", null), new VideoGame(2, 89, "Marja", null),
                new VideoGame(3, 3767, "Qi", null));
    }

    @Test
    void aTimeWithoutItsColonIsStillATime() {
        assertThat(GameList.of("0:00 Highlight Intro\n013 Game 1: Volkath\n1:24 Game 2: Aoi"))
                .extracting(VideoGame::seconds).containsExactly(13, 84);
    }

    @Test
    void theWordForAGameMayBeVietnamese() {
        assertThat(GameList.of("00:10 - Ván 1: Richter\r\n03:01 - VÁN 2 – Y'bneth")).containsExactly(
                new VideoGame(1, 10, "Richter", null), new VideoGame(2, 181, "Y'bneth", null));
    }

    @Test
    void aTextWithoutAListOfGamesHasNone() {
        assertThat(GameList.of(null)).isEmpty();
        assertThat(GameList.of(" ")).isEmpty();
        assertThat(GameList
                .of("Sau cú vấp ở Game 1, Vit cùng FPL đã trở lại.\n0:30 Yena đi đường Tà Thần\n2026 Game 1: Qi"))
                .isEmpty();
    }
}
