package com.wikiaov.gamemode.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.gamemode.internal.domain.GameModeContent.Availability;
import com.wikiaov.gamemode.internal.domain.GameModeContent.ModeHero;
import com.wikiaov.gamemode.internal.domain.GameModeContent.RuleSection;
import com.wikiaov.gamemode.internal.domain.GameModeContent.SpecialItem;
import com.wikiaov.gamemode.internal.domain.ModeTexts.Part;
import com.wikiaov.platform.ApiFieldError;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ModeTextsTest {
    private static final Map<String, Map<String, String>> WORDS = Map.of(
            "Đấu móc", Map.of("en-US", "Hook Wars", "th-TH", "ศึกตะขอ"),
            "Kéo địch về phía mình.", Map.of("en-US", "Pull enemies to your side."),
            "Lối chơi", Map.of("en-US", "How to play"),
            "- Một câu", Map.of("en-US", "- A sentence"),
            "Bên trái", Map.of("th-TH", "ฝั่งซ้าย"));

    @Test
    void aReaderGetsTheirLanguageThenEnglishThenVietnamese() {
        var thai = ModeTexts.inLocale(mode(WORDS), "th-TH");

        assertThat(thai.name()).isEqualTo("ศึกตะขอ");
        assertThat(thai.summary()).isEqualTo("Pull enemies to your side.");
        assertThat(thai.rules()).containsExactly(new RuleSection("Quy trình", "How to play", "- A sentence", null));
        assertThat(thai.heroes().getFirst().group()).isEqualTo("ฝั่งซ้าย");
        assertThat(thai.translations()).isEmpty();
        assertThat(ModeTexts.inLocale(mode(WORDS), "en-US").heroes().getFirst().group()).isEqualTo("Bên trái");
    }

    @Test
    void theLanguageOfADocumentIsThatOfItsLeadText() {
        var content = mode(WORDS);

        assertThat(ModeTexts.localeOf(content, "vi-VN")).isEqualTo("vi-VN");
        assertThat(ModeTexts.localeOf(content, "en-US")).isEqualTo("en-US");
        assertThat(ModeTexts.localeOf(content, "th-TH")).isEqualTo("en-US");
        assertThat(ModeTexts.localeOf(mode(Map.of()), "th-TH")).isEqualTo("vi-VN");
    }

    @Test
    void whatIsNotForReadersStaysAsItIs() {
        var content = mode(Map.of("ENTERTAINMENT", Map.of("en-US", "Fun"), "Mở hữu hạn", Map.of("en-US", "Limited")));

        var english = ModeTexts.inLocale(content, "en-US");

        assertThat(english).isEqualTo(mode(Map.of()));
    }

    @Test
    void namesEachThingOfAModeWithItsTexts() {
        assertThat(ModeTexts.parts(mode(Map.of()))).containsExactly(
                new Part(null, null, "Đấu móc", Map.of("name", "Đấu móc", "summary", "Kéo địch về phía mình.")),
                new Part("rules[0]", null, "Lối chơi",
                        Map.of("group", "Quy trình", "title", "Lối chơi", "body", "- Một câu")),
                new Part("heroes[0]", null, "Bên trái", Map.of("group", "Bên trái")),
                new Part("specialItems[0]", null, "Móc sắt", Map.of("name", "Móc sắt")));
    }

    @Test
    void findsTheTextsOfTheListsInsideAGuide() {
        var trait = ModeTexts.parts(AutoChessFixtures.guide()).stream()
                .filter(part -> "traits[0]".equals(part.path())).findFirst().orElseThrow();

        assertThat(trait.texts()).containsKeys("name", "tiers[0].effect");
    }

    @Test
    void aVietnameseReaderGetsTheWikisWordingOfATextTheGameSaysBadly() {
        var content = mode(Map.of("Kéo địch về phía mình.",
                Map.of("vi-VN", "Dùng móc kéo địch lại gần.", "en-US", "Pull enemies to your side."), "- Một câu",
                Map.of("vi-VN", "- Câu dễ hiểu")));

        assertThat(ModeTexts.inLocale(content, "vi-VN").summary()).isEqualTo("Dùng móc kéo địch lại gần.");
        assertThat(ModeTexts.inLocale(content, "vi-VN").name()).isEqualTo("Đấu móc");
        assertThat(ModeTexts.inLocale(content, "en-US").summary()).isEqualTo("Pull enemies to your side.");
        assertThat(ModeTexts.inLocale(content, "en-US").rules().getFirst().body()).isEqualTo("- Câu dễ hiểu");
        assertThat(ModeTexts.localeOf(content, "vi-VN")).isEqualTo("vi-VN");
        assertThat(ModeTexts.words(content, content.summary())).containsOnlyKeys("en-US");
    }

    @Test
    void dropsTheWordsOfATextThatIsGone() {
        var content = mode(Map.of("Đấu móc", Map.of("en-US", "Hook Wars"), "Câu cũ", Map.of("en-US", "Old text")));

        assertThat(ModeTexts.withoutLeftovers(content).translations()).containsOnlyKeys("Đấu móc");
        assertThat(ModeTexts.withoutLeftovers(mode(WORDS))).isEqualTo(mode(WORDS));
    }

    @Test
    void refusesAnUnknownLanguageAndAnEmptyText() {
        var checks = new ContentChecks();

        ModeTexts.validate(checks,
                mode(Map.of("Đấu móc", Map.of("vi-VN", "Đấu móc", "english", "Hook", "en-US", " "))));

        assertThat(checks.errors()).extracting(ApiFieldError::code)
                .containsExactlyInAnyOrder("INVALID_LOCALE", "REQUIRED");
    }

    private static GameModeContent mode(Map<String, Map<String, String>> translations) {
        return new GameModeContent("Đấu móc", "ENTERTAINMENT", "Kéo địch về phía mình.", null, null,
                new Availability("LIMITED", "Mở hữu hạn", null, null, null, null), null, "NONE",
                List.of(new RuleSection("Quy trình", "Lối chơi", "- Một câu", null)),
                List.of(new ModeHero("grakk", "Grakk", null, "Bên trái")),
                List.of(new SpecialItem("Móc sắt", null, null, null, null, null)), List.of(), translations);
    }
}
