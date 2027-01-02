package com.wikiaov.community.community.internal.collections.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class ItemKindTest {
    private static final String VIDEO = "https://youtu.be/dQw4w9WgXcQ";
    private static final List<String> PICTURES = List.of("https://example.com/a.jpg");

    @Test
    void aPostIsWhatItsReaderComesFor() {
        assertThat(ItemKind.ofPost("VIDEO", VIDEO, List.of())).isEqualTo(ItemKind.VIDEO);
        assertThat(ItemKind.ofPost("TEXT", VIDEO, PICTURES)).isEqualTo(ItemKind.VIDEO);
        assertThat(ItemKind.ofPost("TEXT", null, PICTURES)).isEqualTo(ItemKind.IMAGE);
        assertThat(ItemKind.ofPost("TEXT", null, List.of())).isEqualTo(ItemKind.POST);
        assertThat(ItemKind.ofPost("TEXT", null, null)).isEqualTo(ItemKind.POST);
    }

    @Test
    void newsIsReadForItsWordsWhateverGoesWithThem() {
        assertThat(ItemKind.ofPost("NEWS", VIDEO, PICTURES)).isEqualTo(ItemKind.POST);
    }

    @Test
    void addressesNameKindsInThePlural() {
        assertThat(ItemKind.ofPath("images")).contains(ItemKind.IMAGE);
        assertThat(ItemKind.ofPath("IMAGE")).isEmpty();
    }
}
