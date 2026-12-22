package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TitleReadingTest {
    private static final UUID NAKROTH = UUID.randomUUID();
    private static final UUID TEL_ANNAS = UUID.randomUUID();
    private static final UUID NGO_KHONG = UUID.randomUUID();
    private static final UUID FLOWBORN = UUID.randomUUID();
    private static final UUID FLOWBORN_MAGE = UUID.randomUUID();
    private static final UUID MAX = UUID.randomUUID();

    private final TitleReading reading = TitleReading.of(List.of(
            new HeroName(NAKROTH, List.of("Nakroth", "Nak")),
            new HeroName(TEL_ANNAS, List.of("Tel'Annas")),
            new HeroName(NGO_KHONG, List.of("Ngộ Không", "Wukong")),
            new HeroName(FLOWBORN, List.of("Flowborn")),
            new HeroName(FLOWBORN_MAGE, List.of("Flowborn Mage")),
            new HeroName(MAX, List.of("Max", "", "X"))));

    @Test
    void theFirstCategoryWhoseWordsATitleHoldsWins() {
        assertThat(TitleReading.category("Hướng dẫn chơi Nakroth đi rừng mùa 4")).isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("Hiệu ứng chiêu thức trang phục Tel'Annas Kiếm Thánh"))
                .isEqualTo(LibraryCategory.SKIN);
        assertThat(TitleReading.category("Highlight Saigon Phantom vs V Gaming | ĐTDV mùa Đông 2026"))
                .isEqualTo(LibraryCategory.HIGHLIGHT);
        assertThat(TitleReading.category("Saigon Phantom vs V Gaming - Ván 1 | Đấu Trường Danh Vọng"))
                .isEqualTo(LibraryCategory.ESPORTS);
        assertThat(TitleReading.category("Cập nhật phiên bản mới: cân bằng tướng")).isEqualTo(LibraryCategory.UPDATE);
        assertThat(TitleReading.category("Tướng mới Flowborn ra mắt")).isEqualTo(LibraryCategory.HERO);
        assertThat(TitleReading.category("⚔️ TÂM ĐIỂM TƯỚNG | TAMYN - CHIẾN THẦN QUANG MINH"))
                .isEqualTo(LibraryCategory.HERO);
        assertThat(TitleReading.category("⚔️GIẢI THÍCH CHIÊU THỨC | TAMYN – CHIẾN THẦN QUANG MINH ⚔️"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("Cốt truyện Liên Quân: hoạt hình mới")).isEqualTo(LibraryCategory.LORE);
        assertThat(TitleReading.category("Sự kiện sinh nhật 8 tuổi")).isEqualTo(LibraryCategory.EVENT);
        assertThat(TitleReading.category("Một ngày ở văn phòng")).isEqualTo(LibraryCategory.OTHER);
    }

    @Test
    void aBroadcastOfAMatchIsEsportsWhateverItsTeamsAreCalled() {
        assertThat(TitleReading.category("All Combo vs DG Esports | Bảng A ngày 5 [26.11.2020] - AIC 2020"))
                .isEqualTo(LibraryCategory.ESPORTS);
        assertThat(TitleReading.category(
                "V GAMING VS MDH ESPORTS : KINH NGHIỆM LÊN TIẾNG I ĐTDV MÙA XUÂN 2023 I VÒNG BẢNG 11/03"))
                .isEqualTo(LibraryCategory.ESPORTS);
        assertThat(TitleReading.category("BOX Gaming vs All Combo - Tứ Kết AIC 2020 [05.12.2020]"))
                .isEqualTo(LibraryCategory.ESPORTS);
        assertThat(TitleReading.category("Highlight Saigon Phantom vs V Gaming | ĐTDV mùa Đông 2026"))
                .isEqualTo(LibraryCategory.HIGHLIGHT);
        assertThat(TitleReading.category("Hướng dẫn combo Nakroth vs Murad")).isEqualTo(LibraryCategory.GUIDE);
    }

    @Test
    void interviewsAfterAMatchAndTheWeeklySpotlightAreEsports() {
        assertThat(TitleReading.category("\"MÌNH ĐI MID KHÔNG SỢ NGƯỜI NÀO HẾT!\" - FPL SLEEPY | ĐẤU XONG THẤY SAO?"))
                .isEqualTo(LibraryCategory.ESPORTS);
        assertThat(TitleReading.category("[INTRO CUT] TÂM ĐIỂM TUẦN ĐẤU #5 - BIỆT ĐỘI BÁO THÙ"))
                .isEqualTo(LibraryCategory.ESPORTS);
    }

    @Test
    void aSkinsPickScreenIsASkinAndEitherSpellingOfAStoryFilmIsAStory() {
        assertThat(TitleReading.category("💥 MÀN HÌNH CHỌN TƯỚNG | HAYATE THỨ NGUYÊN VỆ THẦN 💥"))
                .isEqualTo(LibraryCategory.SKIN);
        assertThat(TitleReading.category("🔮 PHIM KĨ XẢO | EVITA TẠO VẬT HẮC ÁM 🔮")).isEqualTo(LibraryCategory.LORE);
        assertThat(TitleReading.category("🔥 PHIM KỸ XẢO | SỔ SỨ MỆNH 96: AIC 2026 🔥"))
                .isEqualTo(LibraryCategory.LORE);
    }

    @Test
    void theBirthdayFestivalIsAnEventEvenWhereItNamesItsMoments() {
        assertThat(TitleReading.category("🔥 NHỮNG KHOẢNH KHẮC ĐÁNG NHỚ TẠI LIÊN QUÂN 10FEST NGÀY 2"))
                .isEqualTo(LibraryCategory.EVENT);
    }

    @Test
    void categoryWordsMatchWholeWordsOnly() {
        assertThat(TitleReading.category("Canvas mới cho mùa này")).isEqualTo(LibraryCategory.OTHER);
        assertThat(TitleReading.category("Top 50 khoảnh khắc")).isEqualTo(LibraryCategory.HIGHLIGHT);
        assertThat(TitleReading.category("Top 50 thú vị")).isEqualTo(LibraryCategory.OTHER);
    }

    @Test
    void anUpdateIsReadWithItsAccentsSoTheMostSkilfulIsNotOne() {
        assertThat(TitleReading.category("TOP 5 HIGHLIGHT ĐẲNG CẤP NHẤT VÒNG PLAY-OFFS | TOP PLAYS #8"))
                .isEqualTo(LibraryCategory.HIGHLIGHT);
        assertThat(TitleReading.category("Đội hình đẳng cấp nhất mùa giải")).isEqualTo(LibraryCategory.OTHER);
        assertThat(TitleReading.category("💥 VALOR TALK | CẬP NHẬT CHI TIẾT HỆ THỐNG GIAO DIỆN 💥"))
                .isEqualTo(LibraryCategory.UPDATE);
    }

    @Test
    void heroesComeInTheOrderTheTitleNamesThemOnceEach() {
        assertThat(reading.heroes("Ngộ Không vs Nakroth: ai mạnh hơn? Nakroth thắng"))
                .containsExactly(NGO_KHONG, NAKROTH);
    }

    @Test
    void aLongerNameWinsOverAShorterOneInsideIt() {
        assertThat(reading.heroes("Flowborn Mage combo")).containsExactly(FLOWBORN_MAGE);
        assertThat(reading.heroes("Flowborn Mage và Flowborn")).containsExactly(FLOWBORN_MAGE, FLOWBORN);
    }

    @Test
    void namesAreReadWithOrWithoutTheirApostropheAndAnyCase() {
        assertThat(reading.heroes("TELANNAS xạ thủ")).containsExactly(TEL_ANNAS);
        assertThat(reading.heroes("Tel’Annas xạ thủ")).containsExactly(TEL_ANNAS);
        assertThat(reading.heroes("wukong #shorts")).containsExactly(NGO_KHONG);
    }

    @Test
    void aNameInsideAnotherWordOrWithoutItsAccentsIsNotAHero() {
        assertThat(reading.heroes("Maximum damage")).isEmpty();
        assertThat(reading.heroes("Ngo Khong")).isEmpty();
        assertThat(reading.heroes("X")).isEmpty();
        assertThat(reading.heroes(null)).isEmpty();
    }

    @Test
    void aCreatorsTitleIsATipWhenItTeachesHowToPlay() {
        assertThat(TitleReading.tip("[Liên Quân] Mẹo Múa Veres Giỏi 🏆 Bí Kíp Đi Top Giúp Bạn Chơi Veres")).isTrue();
        assertThat(TitleReading.tip("Dừng Ngay 3 Sai Lầm Này Nếu Bạn Không Muốn Nakroth Yếu Như 1 Con Lính !!!"))
                .isTrue();
        assertThat(TitleReading.tip("Tulen S2-2026 Liên Quân Mobile | Cách Chơi, Lên Đồ, Phù Hiệu, Bảng Ngọc"))
                .isTrue();
        assertThat(TitleReading.tip("Tại Sao Murad Là Sát Thủ Duy Nhất Không Cần Xuyên Giáp ?")).isTrue();
        assertThat(TitleReading.tip("TOP.1 YENA | HƯỚNG DẪN COMBO CHUẨN JOYSTICK ĐÚNG CÁCH CHO YENA")).isTrue();

        assertThat(TitleReading.tip("Bá Khí Vs Milkyway | Siêu Sao Đại Chiến")).isFalse();
        assertThat(TitleReading.tip("Live 483: Kéo Rank S4-2026 Miễn Phí Ở Mọi Bậc Rank")).isFalse();
        assertThat(TitleReading.tip("Tôi đánh giá Skin Tulen Thiên Cơ Bạch Trạch")).isFalse();
        assertThat(TitleReading.tip("VUX MỘT NGÀY LEO RANK VỚI TẤT CẢ SKIN MURAD COMBO ẢO ẢNH TRẢM")).isFalse();
        assertThat(TitleReading.tip("Highlight BME vs FW | AIC 2026 - Nhánh 2-1")).isFalse();
        assertThat(TitleReading.tip("Zephys đi rừng và trận đấu khó khăn #lienquanmobile")).isFalse();
    }

    @Test
    void aCreatorsTipIsAGuideWhileAnOfficialTitleKeepsItsWords() {
        var title = "[Liên Quân] Mẹo Múa Flo Giỏi 🏅 Bí Kíp Đi Top";
        assertThat(TitleReading.category(title, ChannelKind.CREATOR)).isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category(title, ChannelKind.OFFICIAL)).isEqualTo(TitleReading.category(title));
        assertThat(TitleReading.category("Bá Khí Vs Milkyway | Siêu Sao Đại Chiến", ChannelKind.CREATOR))
                .isEqualTo(LibraryCategory.ESPORTS);
    }
}
