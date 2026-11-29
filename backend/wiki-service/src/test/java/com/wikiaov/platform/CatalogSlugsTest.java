package com.wikiaov.platform;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wikiaov.platform.CatalogSlugs.Violation;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CatalogSlugsTest {
    @ParameterizedTest
    @CsvSource(delimiter = '|', quoteCharacter = '"', value = {
            "Ngộ Không | ngo-khong",
            "Điêu Thuyền | dieu-thuyen",
            "Lữ Bố | lu-bo",
            "Kiếm Muramasa | kiem-muramasa",
            "Eland'orr | eland-orr",
            "Thương Longinus | thuong-longinus",
            "Liệt hoả hồi huyết | liet-hoa-hoi-huyet",
            "Heal | heal",
            "  Flowborn (Xạ thủ)  | flowborn-xa-thu",
            "Eland’orr | eland-orr"})
    void aNameFoldsIntoLowerCaseWordsWithoutAccents(String name, String slug) {
        assertThat(CatalogSlugs.fold(name)).contains(slug);
    }

    @Test
    void aNameInAScriptWithoutLatinLettersHasNoSlug() {
        assertThat(CatalogSlugs.fold("ฮีล")).isEmpty();
        assertThat(CatalogSlugs.fold("治癒")).isEmpty();
        assertThat(CatalogSlugs.fold("Heal 治癒")).isEmpty();
    }

    @Test
    void aNameWithoutLettersOrDigitsHasNoSlug() {
        assertThat(CatalogSlugs.fold(null)).isEmpty();
        assertThat(CatalogSlugs.fold("")).isEmpty();
        assertThat(CatalogSlugs.fold(" - ' ")).isEmpty();
    }

    @Test
    void aNameThatFoldsIntoAUuidHasNoSlug() {
        assertThat(CatalogSlugs.fold(UUID.randomUUID().toString().toUpperCase())).isEmpty();
    }

    @Test
    void aLongNameIsCutBetweenWordsWithinTheLimit() {
        String name = ("Thương " + "a".repeat(10) + " ").repeat(20);

        String slug = CatalogSlugs.fold(name).orElseThrow();

        assertThat(slug).isEqualTo(("thuong-" + "a".repeat(10) + "-").repeat(6) + "thuong");
        assertThat(CatalogSlugs.check(slug)).isEmpty();
    }

    @Test
    void aSingleWordLongerThanTheLimitIsCutAtTheLimit() {
        assertThat(CatalogSlugs.fold("x".repeat(200))).contains("x".repeat(CatalogSlugs.MAX_LENGTH));
    }

    @Test
    void checkNamesTheFirstRuleASlugBreaks() {
        assertThat(CatalogSlugs.check("ngo-khong")).isEmpty();
        assertThat(CatalogSlugs.check("a".repeat(CatalogSlugs.MAX_LENGTH))).isEmpty();
        assertThat(CatalogSlugs.check(null)).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("")).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("Ngo-Khong")).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("ngo--khong")).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("-ngo")).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("ngộ")).contains(Violation.INVALID);
        assertThat(CatalogSlugs.check("a".repeat(CatalogSlugs.MAX_LENGTH + 1))).contains(Violation.TOO_LONG);
        assertThat(CatalogSlugs.check("1bca4c6c-88a3-476c-a3aa-4bb206837745")).contains(Violation.UUID_SHAPED);
    }

    @Test
    void aSuffixIsAppendedWithAHyphenAndKeepsTheWholeWithinTheLimit() {
        assertThat(CatalogSlugs.withSuffix("lu-bo", 2)).isEqualTo("lu-bo-2");

        String longest = ("abcdefghi-").repeat(12).substring(0, CatalogSlugs.MAX_LENGTH - 1) + "z";
        String numbered = CatalogSlugs.withSuffix(longest, 12);

        assertThat(numbered).hasSizeLessThanOrEqualTo(CatalogSlugs.MAX_LENGTH).endsWith("-12");
        assertThat(CatalogSlugs.check(numbered)).isEmpty();
        assertThatThrownBy(() -> CatalogSlugs.withSuffix("lu-bo", 0)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void theFirstFreeSlugIsTheBaseOrItsLowestFreeNumber() {
        assertThat(CatalogSlugs.firstFree("lu-bo", Set.of()::contains)).isEqualTo("lu-bo");
        assertThat(CatalogSlugs.firstFree("lu-bo", Set.of("lu-bo", "lu-bo-2")::contains)).isEqualTo("lu-bo-3");
    }

    @Test
    void aClaimSkipsSlugsOfTheLocaleAndIdentifiersOfOtherOwners() {
        UUID wukong = UUID.randomUUID(), other = UUID.randomUUID();
        var claims = new CatalogSlugs.Claims<UUID>().identifier("wukong", wukong).identifier("ngo-khong", other)
                .slug("vi-VN", "ngo-khong-2", other);

        assertThat(claims.claim("vi-VN", "ngo-khong", wukong)).isEqualTo("ngo-khong-3");
        assertThat(claims.claim("en-US", "wukong", wukong)).isEqualTo("wukong");
        assertThat(claims.claim("vi-VN", "ngo-khong", other)).isEqualTo("ngo-khong");
        assertThat(claims.claim("vi-VN", "ngo-khong", wukong)).isEqualTo("ngo-khong-4");
    }

    @Test
    void theHolderOfASlugIsAnotherOwnerWithTheSlugInThatLocaleOrWithThatIdentifier() {
        UUID wukong = UUID.randomUUID(), other = UUID.randomUUID();
        var claims = new CatalogSlugs.Claims<UUID>().identifier("wukong", wukong).identifier("airi", other)
                .slug("vi-VN", "ngo-khong", wukong).slug("vi-VN", "nu-ninja", other);

        assertThat(claims.holder("vi-VN", "ngo-khong", wukong)).isEmpty();
        assertThat(claims.holder("vi-VN", "wukong", wukong)).isEmpty();
        assertThat(claims.holder("en-US", "nu-ninja", wukong)).isEmpty();
        assertThat(claims.holder("vi-VN", "nu-ninja", wukong)).contains(other);
        assertThat(claims.holder("en-US", "airi", wukong)).contains(other);
    }
}
