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
    private static final UUID YUE = UUID.randomUUID();
    private static final UUID ZILL = UUID.randomUUID();
    private static final UUID THE_FLASH = UUID.randomUUID();

    private final TitleReading reading = TitleReading.of(List.of(
            new HeroName(NAKROTH, List.of("Nakroth", "Nak")),
            new HeroName(TEL_ANNAS, List.of("Tel'Annas")),
            new HeroName(NGO_KHONG, List.of("Ngộ Không", "Wukong")),
            new HeroName(FLOWBORN, List.of("Flowborn")),
            new HeroName(FLOWBORN_MAGE, List.of("Flowborn Mage")),
            new HeroName(MAX, List.of("Max", "", "X")),
            new HeroName(YUE, List.of("Yue")),
            new HeroName(ZILL, List.of("Zill")),
            new HeroName(THE_FLASH, List.of("The Flash"))));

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
    void clipsOfAHerosAbilitiesAreGuidesAndAPlayersSkillIsNot() {
        assertThat(TitleReading.category("Tướng Max | Kỹ năng | Điện tích - Garena Liên Quân Mobile"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("Tướng Astrid | Kỹ Năng |Bạt Kiếm- Garena Liên Quân Mobile"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("Giới thiệu kỹ năng| Bijan: Thần hành truy tung"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("🦈 BỘ CHIÊU THỨC | BILLOW - THÍCH KHÁCH BIỂN SÂU 🦈"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("✨ BỘ CHIÊU THỨC - GOVERRA BÔNG HỒNG THIẾT GIÁP ✨"))
                .isEqualTo(LibraryCategory.GUIDE);
        assertThat(TitleReading.category("Khoa thể hiện kỹ năng với con bài Bolt Baron !!!"))
                .isEqualTo(LibraryCategory.OTHER);
        assertThat(TitleReading.category("Elsu Sứ giả tận thế | Mãn nhãn với bộ chiêu thức"))
                .isEqualTo(LibraryCategory.OTHER);
    }

    @Test
    void howToGetASkinOrJoinAnEventIsNotAGuideToPlaying() {
        assertThat(TitleReading.category("Hướng dẫn nhận Nakroth - Producer Tia Chớp"))
                .isEqualTo(LibraryCategory.EVENT);
        assertThat(TitleReading.category("NHẬN NGAY LAURIEL TINH VÂN SỨ | Hướng dẫn tham gia sự kiện Vòng Quay Sư Tử"))
                .isEqualTo(LibraryCategory.EVENT);
        assertThat(TitleReading.category("Bí kíp nhận FREE Annette Băng Kỳ Lâm")).isEqualTo(LibraryCategory.EVENT);
        assertThat(TitleReading.category("Hướng dẫn tiến hóa Nakroth siêu việt")).isEqualTo(LibraryCategory.SKIN);
        assertThat(TitleReading.category("Hướng dẫn nâng cao tướng Marja, thông thạo ngay khi ra mắt"))
                .isEqualTo(LibraryCategory.GUIDE);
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
    void aHerosNameThatMeansSomethingElseIsNotTheHero() {
        assertThat(reading.heroes("Cách sở hữu IPhone 11 Pro Max và Airpods 2 cực nhanh")).isEmpty();
        assertThat(reading.heroes("Cùng An Japan trải nghiệm ngay Iphone Xs Max Vàng")).isEmpty();
        assertThat(reading.heroes("Căn góc đấm max tầm, NaiLiu bỏ túi Acacia")).isEmpty();
        assertThat(reading.heroes("DCG YUE MÚA ZILL SĂN 4 LỤM QUADKILL")).containsExactly(ZILL);
        assertThat(reading.heroes("DCG Dong 和阿Yue 聯手")).isEmpty();
        assertThat(reading.heroes("DCG Yue trở lại! Tuần trước Yue cầm Zill")).containsExactly(ZILL);
        assertThat(reading.heroes("[Teaser] Trận đấu đầy ân oán giữa GameTv vs The Flash")).isEmpty();
    }

    @Test
    void aHeroNamedBesideSuchAPhraseIsStillFound() {
        assertThat(reading.heroes("Max tặng iPhone 11 Pro Max")).containsExactly(MAX);
        assertThat(reading.heroes("Max đi rừng quá khó chịu")).containsExactly(MAX);
        assertThat(reading.heroes("Yue lên tiếng, DCG thắng")).containsExactly(YUE);
        assertThat(reading.heroes("TOP PLAYS #6 | The Flash - Quá nhanh quá nguy hiểm!")).containsExactly(THE_FLASH);
    }

    @Test
    void namesAreFoundInScriptsThatWriteNoSpaces() {
        var raz = UUID.randomUUID();
        var florentino = UUID.randomUUID();
        var foreign = TitleReading.of(List.of(new HeroName(raz, List.of("Raz", "拉茲")),
                new HeroName(florentino, List.of("Florentino", "弗洛倫"))));

        assertThat(foreign.heroes("【選手視角】球王 ZHENZHE 降臨！神拉茲 3 打 5")).containsExactly(raz);
        assertThat(foreign.heroes("亞洲綠哥 FW NaiLiu 根本就是弗洛倫KING🔥")).containsExactly(florentino);
        assertThat(foreign.heroes("ส่องจอRazขั้นเทพของ FW Zhenzhe")).containsExactly(raz);
        assertThat(foreign.heroes("Một cú Razor")).isEmpty();
    }

    @Test
    void aVideoThatFollowsAPlayerIsThatBeforeAnythingItsTitleSays() {
        var title = "【選手視角】滑到連 ID 都變 IRON BODY🔥《Garena 傳說對決》";

        assertThat(TitleReading.category(title, true)).isEqualTo(LibraryCategory.PLAYER_VIEW);
        assertThat(TitleReading.category(title, false)).isEqualTo(LibraryCategory.OTHER);
        assertThat(TitleReading.category("Hướng dẫn chơi Nakroth", true)).isEqualTo(LibraryCategory.PLAYER_VIEW);
    }
}
