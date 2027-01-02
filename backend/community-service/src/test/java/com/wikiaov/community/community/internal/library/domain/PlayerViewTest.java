package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Titles as the official channels wrote them. */
class PlayerViewTest {
    @ParameterizedTest
    @ValueSource(strings = {
            "VIT MỘT ĐẤM LỤM 3 | GÓC NHÌN TUYỂN THỦ #1 - AIC 2026",
            "【選手視角】球王 ZHENZHE 降臨！神拉茲 3 打 5，FW 強踹 EA 上演驚天翻盤🔥《Garena 傳說對決》",
            "【第一視角】ANK LiTing 身騎白馬殺遍天下🔥不只騎進高地更騎進六強❗《Garena 傳說對決》",
            "▎稻江雙星 DCG XINCHEN 初登板不手軟，與隊友聯手擊敗BMG🔥#GCS2025夏 #傳說對決 #SCV  #POV #XINCHEN",
            "ฟลิกต่อยรวบ 3 สยอง!! ส่องจอ Raz ขั้นเทพของ FW Zhenzhe เมจทีมแชมป์ #RoV นานาชาติ APL 2025🏆 #Shorts",
            "เปิดจอ Eland'orr ของ Myra เก็บ Quad Kill ครั้งแรกใน RoV โปรลีก #RoV #Shorts"})
    void everyRegionsSeriesIsKnownByItsName(String title) {
        assertThat(PlayerView.is(title, null)).isTrue();
    }

    @Test
    void theTagInTheDescriptionIsEnough() {
        assertThat(PlayerView.is("Một đấm lụm 3", "Cùng xem nhé!\n#AIC2026 #POVh")).isTrue();
        assertThat(PlayerView.is("สับไวไฟติดนิ้ว!", "#RoV #RoVPOV #BRU")).isTrue();
    }

    @Test
    void anyOtherUploadIsNone() {
        assertThat(PlayerView.is("【AIC 2026】FW vs SGP 精華", "#AIC2026 #傳說對決")).isFalse();
        assertThat(PlayerView.is("▎國民男友Dwei來報到！陪伴你度過2026新年假期！#DWEI #SCV", null)).isFalse();
        assertThat(PlayerView.is("Top 5 pha xử lý", "#POVERTY")).isFalse();
    }
}
