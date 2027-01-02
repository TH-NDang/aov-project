package com.wikiaov.community.community.internal.channels.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.text.Normalizer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class OtherGameTest {

    @ParameterizedTest
    @ValueSource(strings = {"SGP Jiro | FIFA 16/09", "🔴Live HOK Day 12 Server QQ", "VALORANT กับ กัสๆ",
            "1v1 การ์ด One piece กับพี่F", "เล่นPUBGกับเพื่อน", "FC Mobile24 | mở thẻ", "一起來玩王者榮耀",
            "Leo rank Liên Minh Huyền Thoại"})
    void aTitleThatNamesAnotherGameIsAboutIt(String title) {
        assertThat(OtherGame.named(title)).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"Rank", "12/31 觀眾場", "一把王者教你玩", "chơi vậy hok ổn", "Liên Minh ! Hãy hợp tác với nhau",
            "Draft day", "Toro đi rừng", ""})
    void aTitleThatNamesNoGameCountsAsOurs(String title) {
        assertThat(OtherGame.named(title)).isFalse();
    }

    @ParameterizedTest
    @ValueSource(strings = {"AOV x HOK", "RoV เจอกับ Mobile Legends", "Tuyển thủ Liên Quân chơi Valorant",
            "傳說對決 vs 王者榮耀"})
    void aTitleThatNamesBothGamesCountsAsOurs(String title) {
        assertThat(OtherGame.named(title)).isFalse();
    }

    @Test
    void accentsWrittenApartReadTheSame() {
        var title = "Leo rank Liên Minh Huyền Thoại";

        assertThat(OtherGame.named(Normalizer.normalize(title, Normalizer.Form.NFD))).isTrue();
    }

    @Test
    void noTitleNamesNoGame() {
        assertThat(OtherGame.named(null)).isFalse();
    }
}
