package com.wikiaov.hero.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroKits.Kit;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class HeroKitsTest {
    @Test
    void sharesOfAttackDamageAndAbilityPowerInTheTextNameTheSkillsThatScale() {
        var kit = HeroKits.read(List.of(
                skill("skill-1-1", "Gây 280 (+90%Công vật lý) sát thương vật lý.", List.of("Vật lý")),
                skill("skill-2-1", "Gây 150%Công vật lý + 100%Công phép sát thương.", List.of()),
                skill("skill-3-1", "Mỗi 100 công phép thêm tăng 5% sát thương.", List.of("Phép")),
                skill("skill-0-1", "Hồi 200 (+8% máu tối đa) máu.", List.of())));

        assertThat(kit.attackScaling()).containsExactly("skill-1-1", "skill-2-1");
        assertThat(kit.magicScaling()).containsExactly("skill-2-1", "skill-3-1");
    }

    @Test
    void aStatTheSkillTakesAwayFromTheTargetIsNotAScaling() {
        var kit = HeroKits.read(List.of(skill("skill-1-1", "Giảm 20% công vật lý của mục tiêu.", List.of())));

        assertThat(kit.attackScaling()).isEmpty();
    }

    @Test
    void theGamesDamageTagsNameTheDamageTypesAndMixedDamageCountsAsBoth() {
        var kit = HeroKits.read(List.of(
                skill("skill-1-1", "Gây sát thương.", List.of("<color=#ff9a3d>Vật lý</color>", "Làm chậm")),
                skill("skill-2-1", "Gây sát thương.", List.of("ST hỗn hợp")),
                skill("skill-3-1", "Gây sát thương.", List.of("Chuẩn"))));

        assertThat(kit.physicalDamage()).containsExactly("skill-1-1", "skill-2-1");
        assertThat(kit.magicDamage()).containsExactly("skill-2-1");
        assertThat(kit.trueDamage()).containsExactly("skill-3-1");
    }

    @Test
    void aSkillWithoutADamageTagTakesTheDamageTypesItsTextDeals() {
        var kit = HeroKits.read(List.of(
                skill("skill-1-1", "Kẻ địch trúng chiêu chịu 300 sát thương phép.", List.of("Khống chế")),
                skill("skill-2-1", "Giảm 30% sát thương vật lý phải nhận.", List.of()),
                skill("skill-3-1", "Gây 100 sát thương phép.", List.of("Vật lý"))));

        assertThat(kit.magicDamage()).containsExactly("skill-1-1");
        assertThat(kit.physicalDamage()).containsExactly("skill-3-1");
    }

    @Test
    void englishTextIsReadTheSameWay() {
        var kit = HeroKits.read(List.of(skill("skill-1-1", "Deals 200 (+60% bonus Ability Power) magic damage.",
                List.of())));

        assertThat(kit.magicScaling()).containsExactly("skill-1-1");
        assertThat(kit.magicDamage()).containsExactly("skill-1-1");
    }

    @Test
    void aHeroThatHoldsFormsDoesWhatAnyOfItsFormsDoes() {
        var melee = new Kit(List.of("skill-1-1"), List.of(), List.of("skill-1-1"), List.of(), List.of());
        var ranged = new Kit(List.of("skill-1-1", "skill-2-1"), List.of(), List.of(), List.of("skill-2-1"),
                List.of());

        var kit = Kit.union(List.of(melee, ranged));

        assertThat(kit.attackScaling()).containsExactly("skill-1-1", "skill-2-1");
        assertThat(kit.physicalDamage()).containsExactly("skill-1-1");
        assertThat(kit.magicDamage()).containsExactly("skill-2-1");
    }

    private static Skill skill(String key, String description, List<String> tags) {
        return new Skill(key, SkillKind.ACTIVE, null, 1, null,
                List.of(new SkillTranslation("vi-VN", "Chiêu", description)),
                List.of(new Effect(HeroKits.SOURCE_SNAPSHOT, Map.of("tags", tags))));
    }
}
