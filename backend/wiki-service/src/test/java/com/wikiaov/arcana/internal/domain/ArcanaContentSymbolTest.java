package com.wikiaov.arcana.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.platform.CatalogText.Stat;
import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Arcana that share the symbol of their picture are told by their stats, as the game hands the pictures out. */
class ArcanaContentSymbolTest {
    private static ArcanaContent arcana(String color, String... keys) {
        List<Stat> stats = Arrays.stream(keys).map(key -> new Stat(key, BigDecimal.ONE, null)).toList();
        return new ArcanaContent(null, color, 3, stats, List.of(), null);
    }

    @Test
    void redFollowsTheAttackItGives() {
        assertThat(arcana("RED", "critical-chance", "critical-damage").symbolOrder()).isZero();
        assertThat(arcana("RED", "magic-attack", "attack-speed").symbolOrder()).isEqualTo(1);
        assertThat(arcana("RED", "attack-speed", "max-health", "armor").symbolOrder()).isEqualTo(2);
        assertThat(arcana("RED", "physical-attack", "physical-lifesteal").symbolOrder()).isEqualTo(3);
    }

    @Test
    void purpleFollowsHealingByHitsOrHealth() {
        assertThat(arcana("PURPLE", "magic-attack", "magic-lifesteal").symbolOrder()).isZero();
        assertThat(arcana("PURPLE", "max-health", "critical-chance").symbolOrder()).isEqualTo(1);
        assertThat(arcana("PURPLE", "movement-speed", "attack-speed").symbolOrder()).isEqualTo(2);
    }

    @Test
    void greenFollowsCooldownsOrArmor() {
        assertThat(arcana("GREEN", "magic-penetration").symbolOrder()).isZero();
        assertThat(arcana("GREEN", "cooldown-reduction", "max-health").symbolOrder()).isEqualTo(1);
        assertThat(arcana("GREEN", "armor-penetration").symbolOrder()).isEqualTo(2);
    }

    @Test
    void unknownColorOrNoStatsHasNoPlace() {
        assertThat(arcana(null, "armor").symbolOrder()).isNull();
        assertThat(arcana("RED").symbolOrder()).isNull();
    }
}
