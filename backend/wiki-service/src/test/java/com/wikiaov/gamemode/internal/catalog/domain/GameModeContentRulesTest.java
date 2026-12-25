package com.wikiaov.gamemode.internal.catalog.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.gamemode.internal.domain.GameModeContent;
import com.wikiaov.gamemode.internal.domain.GameModeContent.Availability;
import com.wikiaov.gamemode.internal.domain.GameModeContent.Duration;
import com.wikiaov.gamemode.internal.domain.GameModeContent.ModeHero;
import com.wikiaov.gamemode.internal.domain.GameModeContent.RuleSection;
import com.wikiaov.gamemode.internal.domain.GameModeContent.SpecialItem;
import com.wikiaov.platform.ApiFieldError;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class GameModeContentRulesTest {
    @Test
    void aNewModeCanBeSavedAndPublishedWithOnlyItsNameAndGroup() {
        var content = GameModeContent.initial("Cờ Liên quân", "ENTERTAINMENT");

        assertThat(GameModeContentRules.validate(content)).isEmpty();
        assertThat(GameModeContentRules.missingFields(content)).isEmpty();
        assertThat(GameModeContentRules.missingFields(GameModeContent.initial(" ", null)))
                .containsExactly("name", "group");
    }

    @Test
    void rejectsUnknownValuesAndInvertedRanges() {
        var content = new GameModeContent("Vua tốc độ", "CASUAL", null, null, new Duration(9, 5),
                new Availability("SOON", "Mở hữu hạn 14 giờ", LocalDate.of(2026, 11, 9), LocalDate.of(2026, 11, 8),
                        null, null),
                null, "MOBA", null, null, null, null, null);

        assertThat(GameModeContentRules.validate(content)).extracting(ApiFieldError::path)
                .containsExactlyInAnyOrder("group", "guideKind", "duration.maxMinutes", "availability.status",
                        "availability.endsOn");
    }

    @Test
    void keepsTheGameLabelWithoutDerivingDates() {
        var availability = new Availability("LIMITED", "Mở hữu hạn 14 giờ", null, null, null, null);
        var content = new GameModeContent("Đấu móc", "ENTERTAINMENT", null, null, new Duration(5, 9), availability,
                null, null, List.of(), List.of(), List.of(), List.of(), null);

        assertThat(GameModeContentRules.validate(content)).isEmpty();
        assertThat(content.availability().startsOn()).isNull();
        assertThat(content.guideKind()).isEqualTo("NONE");
    }

    @Test
    void acceptsALongEnchantmentListWithItsGroupsAndTiers() {
        var cards = IntStream.range(0, 120)
                .mapToObj(i -> new SpecialItem("Card " + i, null, null, "Enchantments", "Critical", "ADVANCED"))
                .toList();

        assertThat(GameModeContentRules.validate(withLists(List.of(), List.of(), cards))).isEmpty();
    }

    @Test
    void rejectsAnUnknownTierAndTooLongGroupNames() {
        var hero = new ModeHero("zip", "Zip", null, "x".repeat(121));
        var card = new SpecialItem("Card", null, null, "x".repeat(121), "x".repeat(121), "GOLD");

        assertThat(GameModeContentRules.validate(withLists(List.of(), List.of(hero), List.of(card))))
                .extracting(ApiFieldError::path)
                .containsExactlyInAnyOrder("heroes[0].group", "specialItems[0].section", "specialItems[0].group",
                        "specialItems[0].tier");
    }

    @Test
    void countsThePicturesOfTheRulesAmongTheAssets() {
        var picture = UUID.randomUUID();
        var icon = UUID.randomUUID();
        var content = withLists(
                List.of(new RuleSection(null, "With a picture", null, picture),
                        new RuleSection(null, "Without a picture", null, null)),
                List.of(), List.of(new SpecialItem("Card", null, icon, null, null, null)));

        assertThat(GameModeContentRules.assets(content)).containsExactly(picture, icon);
    }

    private static GameModeContent withLists(List<RuleSection> rules, List<ModeHero> heroes,
            List<SpecialItem> specialItems) {
        return new GameModeContent("Mode", "ENTERTAINMENT", null, null, null,
                new Availability("LIMITED", null, null, null, null, null), null, null, rules, heroes, specialItems,
                List.of(), null);
    }
}
