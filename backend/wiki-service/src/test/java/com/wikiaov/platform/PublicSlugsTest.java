package com.wikiaov.platform;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.platform.PublicSlugs.Change;
import com.wikiaov.platform.PublicSlugs.LocaleView;
import com.wikiaov.platform.PublicSlugs.RetiredSlug;
import com.wikiaov.platform.PublicSlugs.Row;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class PublicSlugsTest {
    private static final Instant FIRST = Instant.parse("2026-11-01T00:00:00Z");
    private static final Instant SECOND = Instant.parse("2026-11-02T00:00:00Z");
    private static final Instant THIRD = Instant.parse("2026-11-03T00:00:00Z");
    private static final List<Row> ROWS = List.of(
            new Row("vi-VN", "ngo-khong-moi", THIRD, null),
            new Row("vi-VN", "ngo-khong", FIRST, SECOND),
            new Row("vi-VN", "ton-ngo-khong", SECOND, THIRD),
            new Row("en-US", "wukong", FIRST, null));

    @Test
    void anIndexEntryListsTheCurrentSlugPerLocaleAndTheRetiredOnesOldestFirst() {
        UUID id = UUID.randomUUID();

        var entry = PublicSlugs.entry(PublicSlugs.HERO, id, "wukong", ROWS, List.of("ngo-khong-cu", "ngokhong"));

        assertThat(entry.slugs()).containsExactly(Map.entry("en-US", "wukong"), Map.entry("vi-VN", "ngo-khong-moi"));
        assertThat(entry.retired()).containsExactly(Map.entry("vi-VN", List.of("ngo-khong", "ton-ngo-khong")));
        assertThat(entry.aliases()).containsExactly("ngo-khong-cu", "ngokhong");
        assertThat(entry).extracting(PublicSlugs.Entry::kind, PublicSlugs.Entry::id, PublicSlugs.Entry::code)
                .containsExactly("hero", id, "wukong");
    }

    @Test
    void anIndexEntryReadsBackFromJsonAsTheSameEntry() throws Exception {
        var json = JsonMapper.builder().build();
        var entry = PublicSlugs.entry(PublicSlugs.TERM, null, "la-chan", ROWS, List.of());

        var copy = json.readValue(json.writeValueAsString(entry), PublicSlugs.Entry.class);

        assertThat(copy).isEqualTo(entry);
        assertThat(json.writeValueAsString(copy)).isEqualTo(json.writeValueAsString(entry));
    }

    @Test
    void theEditorViewHasOneRowForEveryWikiLocale() {
        var view = PublicSlugs.view(ROWS.subList(0, 3));

        assertThat(view.entries()).containsExactly(
                new LocaleView("vi-VN", "ngo-khong-moi",
                        List.of(new RetiredSlug("ngo-khong", SECOND), new RetiredSlug("ton-ngo-khong", THIRD))),
                new LocaleView("en-US", null, List.of()));
    }

    @Test
    void settingASlugKeepsTheCurrentOneRevivesARetiredOneOrCreatesANewOne() {
        assertThat(PublicSlugs.change(ROWS, "vi-VN", "ngo-khong-moi")).isEqualTo(Change.UNCHANGED);
        assertThat(PublicSlugs.change(ROWS, "vi-VN", "ngo-khong")).isEqualTo(Change.REVIVE);
        assertThat(PublicSlugs.change(ROWS, "en-US", "ngo-khong")).isEqualTo(Change.CREATE);
        assertThat(PublicSlugs.change(List.of(), "vi-VN", "ngo-khong")).isEqualTo(Change.CREATE);
    }
}
