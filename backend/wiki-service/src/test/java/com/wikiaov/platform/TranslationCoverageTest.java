package com.wikiaov.platform;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.wikiaov.platform.TranslationCoverage.Field;
import java.util.List;
import org.junit.jupiter.api.Test;

class TranslationCoverageTest {
    @Test
    void aFieldListsTheLocalesItIsWrittenInVietnameseFirstThenEnglishThenByTag() {
        var texts = TranslationCoverage.texts("name").put("zh-TW", "name", "治癒").put("en-US", "name", "Heal")
                .put("vi-VN", "name", "Cấp cứu").put("th-TH", "name", "ฮีล");

        assertThat(texts.fields()).containsExactly(new Field("name", "Cấp cứu",
                List.of("vi-VN", "en-US", "th-TH", "zh-TW"), List.of()));
    }

    @Test
    void aTranslationThatRepeatsTheVietnameseWithVietnameseLettersIsCopiedNotWritten() {
        var texts = TranslationCoverage.texts("name").put("vi-VN", "name", "Kiếm Ngắn").put("en-US", "name",
                " Kiếm Ngắn ");

        assertThat(texts.fields()).containsExactly(new Field("name", "Kiếm Ngắn", List.of("vi-VN"),
                List.of("en-US")));
    }

    @Test
    void aNameWrittenAlikeInEveryLanguageCountsAsWritten() {
        var texts = TranslationCoverage.texts("name").put("vi-VN", "name", "Airi").put("en-US", "name", "Airi");

        assertThat(texts.fields()).containsExactly(new Field("name", "Airi", List.of("vi-VN", "en-US"),
                List.of()));
    }

    @Test
    void aBlankTextCountsAsNoneAndAFieldNoLocaleWritesIsLeftOut() {
        var texts = TranslationCoverage.texts("name", "lore").put("vi-VN", "name", "Airi").put("vi-VN", "lore", " ")
                .put("en-US", "lore", null);

        assertThat(texts.fields()).extracting(Field::key).containsExactly("name");
    }

    @Test
    void aFieldWithoutVietnameseIsTranslatedFromTheFirstLocaleThatHasIt() {
        var texts = TranslationCoverage.texts("name").put("th-TH", "name", "ฮีล").put("en-US", "name", "Heal");

        assertThat(texts.fields()).extracting(Field::source).containsExactly("Heal");
    }

    @Test
    void fieldsKeepTheOrderTheyWereDeclaredIn() {
        var texts = TranslationCoverage.texts("name", "description").put("vi-VN", "description", "Mô tả")
                .put("vi-VN", "name", "Tên");

        assertThat(texts.fields()).extracting(Field::key).containsExactly("name", "description");
    }

    @Test
    void theNameIsTheVietnameseOneElseTheEnglishOneElseTheFallback() {
        assertThat(TranslationCoverage.texts("name").put("en-US", "name", "Heal").put("vi-VN", "name", "Cấp cứu")
                .name("name", "cap-cuu")).isEqualTo("Cấp cứu");
        assertThat(TranslationCoverage.texts("name").put("en-US", "name", "Heal").name("name", "cap-cuu"))
                .isEqualTo("Heal");
        assertThat(TranslationCoverage.texts("name").name("name", "cap-cuu")).isEqualTo("cap-cuu");
    }

    @Test
    void anUnknownFieldIsRefused() {
        assertThatThrownBy(() -> TranslationCoverage.texts("name").put("vi-VN", "title", "Danh hiệu"))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void effectsReadAsOneTextOneEffectPerLine() {
        var effects = List.of(new CatalogText.Effect("a", "Nội tại", "Tăng công.", "PASSIVE"),
                new CatalogText.Effect("b", "", "", "PASSIVE"),
                new CatalogText.Effect("c", null, "Hồi máu.", "ACTIVE"));

        assertThat(TranslationCoverage.effectsText(effects)).isEqualTo("Nội tại Tăng công.\nHồi máu.");
        assertThat(TranslationCoverage.effectsText(List.of())).isNull();
        assertThat(TranslationCoverage.effectsText(null)).isNull();
    }
}
