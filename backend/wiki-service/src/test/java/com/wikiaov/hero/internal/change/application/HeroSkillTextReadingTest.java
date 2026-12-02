package com.wikiaov.hero.internal.change.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.change.persistence.HeroPatchChangeSetRepository.Header;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory.Entry;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.MechanicChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.OtherChangeClassification;
import com.wikiaov.hero.internal.change.persistence.entity.SkillChangeClassification;
import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.platform.CatalogLocales;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroSkillTextReadingTest {
    private final HeroPatchHistory history = mock(HeroPatchHistory.class);
    private final HeroSkillTextReading reading = new HeroSkillTextReading(history);
    private final UUID heroId = UUID.randomUUID();
    private final UUID first = UUID.randomUUID();
    private final UUID second = UUID.randomUUID();
    private final UUID third = UUID.randomUUID();
    private final UUID fourth = UUID.randomUUID();
    private final Map<UUID, Long> ordinals = Map.of(first, 1L, second, 2L, third, 3L, fourth, 4L);

    private static Skills skills(String description) {
        return new Skills(List.of(new Skill("skill-2-1", SkillKind.ACTIVE, null, 2, null,
                List.of(new SkillTranslation("vi-VN", "Lời nguyền", description)),
                List.of(new Effect("SOURCE_SNAPSHOT", Map.of())))), List.of());
    }

    @Test
    void anEarlierPatchUndoesEveryLaterChangeNewestFirst() {
        recorded(entry(third, skill("stunSeconds", "0.75", "0.5")),
                entry(second, skill("physicalDamage", "150 + 30*(rank-1) + 0.6*physicalAttack",
                        "180 + 36*(rank-1) + 0.7*physicalAttack"), mechanic()),
                entry(first, skill("physicalDamage", "100 + 30*(rank-1) + 0.6*physicalAttack",
                        "150 + 30*(rank-1) + 0.6*physicalAttack")));
        var now = skills("Gây 180 <color=#C6633E>(+70%Công vật lý)</color> sát thương và choáng 0.5 giây.");

        var derived = reading.earlier(heroId, now, 3, 1, ordinals).orElseThrow();

        assertThat(derived.skills().skills().getFirst().translations().getFirst().description())
                .isEqualTo("Gây 150 <color=#C6633E>(+60%Công vật lý)</color> sát thương và choáng 0.75 giây.");
        assertThat(derived.applied()).isEqualTo(2);
        assertThat(derived.unapplied()).isZero();
        assertThat(derived.mechanics()).isEqualTo(1);
    }

    @Test
    void anEarlierPatchWithoutTextChangesInBetweenKeepsTheObservedText() {
        recorded(entry(second, fix()));

        assertThat(reading.earlier(heroId, skills("Gây 180."), 3, 1, ordinals)).isEmpty();
    }

    @Test
    void aLaterPatchNamesTheLatestOneThatChangedSkillText() {
        recorded(entry(fourth, fix()),
                entry(third, mechanic()),
                entry(second, skill("stunSeconds", "0.75", "0.5")),
                entry(first, skill("stunSeconds", "1", "0.75")));

        assertThat(reading.behind(heroId, 1, 4, ordinals)).contains(third);
        assertThat(reading.behind(heroId, 1, 2, ordinals)).contains(second);
        assertThat(reading.behind(heroId, 3, 4, ordinals)).isEmpty();
    }

    private void recorded(Entry... entries) {
        when(history.forHero(heroId, CatalogLocales.DEFAULT)).thenReturn(List.of(entries));
    }

    private Entry entry(UUID variant, HeroChangeClassification... changes) {
        var header = mock(Header.class);
        when(header.getId()).thenReturn(UUID.randomUUID());
        when(header.getPatchVariantId()).thenReturn(variant);
        return new Entry(header, null, null, null, List.of(changes), Map.of());
    }

    private static SkillChangeClassification skill(String field, String oldValue, String newValue) {
        var change = new SkillChangeClassification();
        change.setId(UUID.randomUUID());
        change.setSkillKey("skill-2-1");
        change.setFieldKey(field);
        change.setOldValue(oldValue);
        change.setNewValue(newValue);
        return change;
    }

    private static MechanicChangeClassification mechanic() {
        var change = new MechanicChangeClassification();
        change.setId(UUID.randomUUID());
        change.setMechanicKey("Chiêu 2");
        change.setDescription("Thêm hiệu ứng làm chậm.");
        return change;
    }

    private static OtherChangeClassification fix() {
        var change = new OtherChangeClassification();
        change.setId(UUID.randomUUID());
        return change;
    }
}
