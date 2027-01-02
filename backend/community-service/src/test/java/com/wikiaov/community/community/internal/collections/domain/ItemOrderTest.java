package com.wikiaov.community.community.internal.collections.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ItemOrderTest {
    private static final UUID A = UUID.randomUUID();
    private static final UUID B = UUID.randomUUID();
    private static final UUID C = UUID.randomUUID();

    @Test
    void anItemGoesRightBeforeTheOneNamed() {
        assertThat(ItemOrder.moved(List.of(A, B, C), C, A)).containsExactly(C, A, B);
        assertThat(ItemOrder.moved(List.of(A, B, C), A, C)).containsExactly(B, A, C);
    }

    @Test
    void withoutOneNamedItGoesToTheEnd() {
        assertThat(ItemOrder.moved(List.of(A, B, C), A, null)).containsExactly(B, C, A);
    }

    @Test
    void beforeItselfItStaysWhereItIs() {
        assertThat(ItemOrder.moved(List.of(A, B, C), B, B)).containsExactly(A, B, C);
    }
}
