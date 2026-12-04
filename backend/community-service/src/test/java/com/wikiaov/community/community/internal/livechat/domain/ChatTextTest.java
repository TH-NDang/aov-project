package com.wikiaov.community.community.internal.livechat.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ChatTextTest {
    @Test
    void lineBreaksAndRunsOfSpacesBecomeOneSpace() {
        assertThat(ChatText.clean("  Gánh   team\n\nđi  anh  ")).contains("Gánh team đi anh");
    }

    @Test
    void controlAndDirectionCharactersAreDroppedButEmojiJoinersStay() {
        assertThat(ChatText.clean("gg‮ez\u0007")).contains("ggez");
        assertThat(ChatText.clean("👨‍👩‍👧")).contains("👨‍👩‍👧");
    }

    @Test
    void nothingLeftToSayIsNoMessage() {
        assertThat(ChatText.clean(" \n\t​ ")).isEmpty();
        assertThat(ChatText.clean(null)).isEmpty();
    }

    @Test
    void aMessageIsCountedInCharactersAsPeopleCountThem() {
        assertThat(ChatText.clean("😀".repeat(ChatText.MAX_LENGTH))).isPresent();
        assertThatThrownBy(() -> ChatText.clean("a".repeat(ChatText.MAX_LENGTH + 1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void theSameMessageIsRecognisedWhateverItsCaseAndPunctuation() {
        assertThat(ChatText.sameness("GG WP!!!")).isEqualTo(ChatText.sameness("gg wp"));
    }
}
