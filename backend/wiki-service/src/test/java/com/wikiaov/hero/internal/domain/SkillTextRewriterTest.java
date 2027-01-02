package com.wikiaov.hero.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Line;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Place;
import com.wikiaov.hero.internal.domain.SkillTextRewriter.Status;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SkillTextRewriterTest {
    private static final String VI = "Ngay khi tung chiêu tạo một vùng gây 60 <color=#C6633E>(+13%Công vật lý)</color> "
            + "sát thương chuẩn mỗi 0.5 giây. Dấu ấn bùng nổ gây thêm 330 <color=#C6633E>(+100%Công vật lý)</color> "
            + "sát thương chuẩn và câm lặng 1 giây.";
    private static final String EN = "Creates a zone that deals 60 <color=#C6633E>(+13% Attack Damage)</color> true "
            + "damage every 0.5 seconds. The mark bursts for an extra 330 <color=#C6633E>(+100% Attack Damage)</color> "
            + "true damage and silences for 1 second.";

    private static Skill ultimate() {
        Map<String, Object> table = Map.of("column_labels", List.of("Lv 1", "Lv 2", "Lv 3"), "rows", List.of(
                Map.of("label", "ST gốc", "display_values", List.of("60", "90", "120")),
                Map.of("label", "ST nổ dấu ấn", "display_values", List.of("330", "495", "660")),
                Map.of("label", "Hồi chiêu", "display_values", List.of("40", "35", "30"))));
        Map<String, Object> snapshot = Map.of("patchCode", "2026-10-30", "levelTable", table,
                "cooldown", Map.of("unit", "seconds", "value", 40, "display", "<color=#D07649>H.chiêu: 40s</color>"),
                "energyCost", Map.of("value", 100, "display", "<color=#62A2CC>N.lượng: 100</color>"));
        return new Skill("skill-3-1", SkillKind.ACTIVE, null, 3, null,
                List.of(new SkillTranslation("vi-VN", "Diệt quỷ", VI), new SkillTranslation("en-US", "Hunt", EN)),
                List.of(new Effect("SOURCE_SNAPSHOT", snapshot)));
    }

    private static Line line(String field, String from, String to) {
        return new Line(UUID.randomUUID(), "skill-3-1", field, from, to);
    }

    @Test
    void writesTheNewValueIntoEveryDescriptionAndTheLevelTable() {
        var result = SkillTextRewriter.apply(List.of(ultimate()), List.of(
                line("trueDamage", "60 + 30*(rank-1) + 0.13*physicalAttack", "50 + 25*(rank-1) + 0.2*physicalAttack"),
                line("explosionDamage", "330 + 165*(rank-1) + 1.0*physicalAttack",
                        "300 + 150*(rank-1) + 1.2*physicalAttack")));

        assertThat(result.outcomes()).allSatisfy(outcome -> {
            assertThat(outcome.status()).isEqualTo(Status.APPLIED);
            assertThat(outcome.places()).containsExactlyInAnyOrder(Place.DESCRIPTION, Place.LEVEL_TABLE);
            assertThat(outcome.locales()).containsExactlyInAnyOrder("vi-VN", "en-US");
        });
        var skill = result.skills().getFirst();
        assertThat(skill.translations().get(0).description())
                .contains("gây 50 <color=#C6633E>(+20%Công vật lý)</color>")
                .contains("thêm 300 <color=#C6633E>(+120%Công vật lý)</color>");
        assertThat(skill.translations().get(1).description())
                .contains("deals 50 <color=#C6633E>(+20% Attack Damage)</color>");
        assertThat(rows(skill)).containsExactly(List.of("50", "75", "100"), List.of("300", "450", "600"),
                List.of("40", "35", "30"));
    }

    @Test
    void readsTheStatNamesAndBracketsOfEveryLanguage() {
        String red = "<color=#C6633E>";
        var skill = ultimate().withTranslations(List.of(
                new SkillTranslation("zh-TW", "獵殺", "造成60（每英雄等級+5）" + red + "（+13%額外物理攻擊）</color>真實傷害，沉默1秒。"),
                new SkillTranslation("th-TH", "ล่า", "สร้างความเสียหายจริง 60 (+5 ต่อเลเวลฮีโร่) " + red
                        + "(+13% พลังโจมตีเพิ่มเติม)</color> หน่วย"),
                new SkillTranslation("id-ID", "Buru", "Memberikan 60 (+5 tiap level hero) " + red
                        + "(+13% Attack Damage tambahan)</color> true damage.")));

        var result = SkillTextRewriter.apply(List.of(skill), List.of(line("trueDamage",
                "60 + 5*heroLevel + 0.13*bonusPhysicalAttack", "50 + 8*heroLevel + 0.2*bonusPhysicalAttack")));

        assertThat(result.outcomes().getFirst().locales()).containsExactlyInAnyOrder("zh-TW", "th-TH", "id-ID");
        assertThat(result.skills().getFirst().translations()).extracting(SkillTranslation::description)
                .containsExactly("造成50（每英雄等級+8）" + red + "（+20%額外物理攻擊）</color>真實傷害，沉默1秒。",
                        "สร้างความเสียหายจริง 50 (+8 ต่อเลเวลฮีโร่) " + red + "(+20% พลังโจมตีเพิ่มเติม)</color> หน่วย",
                        "Memberikan 50 (+8 tiap level hero) " + red
                                + "(+20% Attack Damage tambahan)</color> true damage.");
    }

    @Test
    void readsTheWordsEachGameWritesForARatio() {
        String purple = "<color=#9A71E2>";
        var skill = ultimate().withTranslations(List.of(
                new SkillTranslation("zh-TW", "爆炎彈", "造成260" + purple + "（+56%魔法加成）</color>點魔法傷害。"),
                new SkillTranslation("th-TH", "Explosive Fireball",
                        "สร้างความเสียหายเวท 260 " + purple + "(+56% AP)</color>"),
                new SkillTranslation("id-ID", "Explosive Fireball",
                        "Menimbulkan 260 " + purple + "(+56% Magic Power)</color> Magic Damage.")));

        var result = SkillTextRewriter.apply(List.of(skill),
                List.of(line("magicDamage", "260 + 52*(rank-1) + 0.56*magicAttack",
                        "240 + 52*(rank-1) + 0.6*magicAttack")));

        assertThat(result.outcomes().getFirst().locales()).containsExactlyInAnyOrder("zh-TW", "th-TH", "id-ID");
        assertThat(result.skills().getFirst().translations()).extracting(SkillTranslation::description)
                .containsExactly("造成240" + purple + "（+60%魔法加成）</color>點魔法傷害。",
                        "สร้างความเสียหายเวท 240 " + purple + "(+60% AP)</color>",
                        "Menimbulkan 240 " + purple + "(+60% Magic Power)</color> Magic Damage.");
    }

    @Test
    void goesBackwardByWritingTheOldValue() {
        var forward = SkillTextRewriter.apply(List.of(ultimate()),
                List.of(line("trueDamage", "60 + 30*(rank-1) + 0.13*physicalAttack",
                        "50 + 25*(rank-1) + 0.2*physicalAttack")));
        var back = SkillTextRewriter.apply(forward.skills(),
                List.of(line("trueDamage", "50 + 25*(rank-1) + 0.2*physicalAttack",
                        "60 + 30*(rank-1) + 0.13*physicalAttack")));

        assertThat(back.skills().getFirst().translations().get(0).description()).isEqualTo(VI);
        assertThat(rows(back.skills().getFirst()).getFirst()).containsExactly("60", "90", "120");
    }

    @Test
    void aCooldownChangesTheHeaderAndItsOwnRowOnly() {
        var result = SkillTextRewriter.apply(List.of(ultimate()),
                List.of(line("cooldownSeconds", "40 - 5*(rank-1)", "45 - 5*(rank-1)")));

        var outcome = result.outcomes().getFirst();
        assertThat(outcome.places()).containsExactlyInAnyOrder(Place.COOLDOWN, Place.LEVEL_TABLE);
        var snapshot = result.skills().getFirst().effects().getFirst().metadata();
        @SuppressWarnings("unchecked")
        var cooldown = (Map<String, Object>) snapshot.get("cooldown");
        assertThat(cooldown).containsEntry("value", 45).containsEntry("display", "<color=#D07649>H.chiêu: 45s</color>");
        assertThat(rows(result.skills().getFirst()).get(2)).containsExactly("45", "40", "35");
        assertThat(result.skills().getFirst().translations().get(0).description()).isEqualTo(VI);
    }

    @Test
    void anOnlyGrowthChangeOfACooldownWithoutItsRowLeavesTheHeaderAsItIs() {
        var skill = ultimate();
        var noRow = SkillTextRewriter.apply(List.of(skill),
                List.of(line("cooldownSeconds", "40", "40 - 2*(rank-1)")));

        assertThat(noRow.outcomes().getFirst().status()).isEqualTo(Status.UNCHANGED);
    }

    @Test
    void aValueShownMoreThanOnceIsLeftForAnEditor() {
        var skill = ultimate().withTranslations(List.of(new SkillTranslation("vi-VN", "Diệt quỷ",
                VI + " Kẻ địch bị làm chậm 30% trong 1 giây.")));
        var result = SkillTextRewriter.apply(List.of(skill), List.of(line("silenceSeconds", "1", "1.5")));

        assertThat(result.outcomes().getFirst().status()).isEqualTo(Status.AMBIGUOUS);
        assertThat(result.skills().getFirst()).isEqualTo(skill);
    }

    @Test
    void aPlainValueFoundOnceIsReplaced() {
        var result = SkillTextRewriter.apply(List.of(ultimate()), List.of(line("tickSeconds", "0.5", "0.4")));

        assertThat(result.outcomes().getFirst().status()).isEqualTo(Status.APPLIED);
        assertThat(result.skills().getFirst().translations().get(0).description()).contains("mỗi 0.4 giây");
    }

    @Test
    void reportsWhatItCannotPlace() {
        var result = SkillTextRewriter.apply(List.of(ultimate()), List.of(
                line("range", "7.75m", "7.5m"),
                line("note", "Không còn hồi máu", "Hồi máu 5%"),
                new Line(UUID.randomUUID(), "skill-9-1", "magicDamage", "1", "2"),
                line("explosionDamage", "330 + 165*(rank-1) + 1.0*physicalAttack",
                        "330 + 165*(rank-1) + 1.0*physicalAttack")));

        assertThat(result.outcomes()).extracting(SkillTextRewriter.Outcome::status)
                .containsExactly(Status.NOT_FOUND, Status.NOT_READ, Status.NO_SKILL, Status.UNCHANGED);
        assertThat(result.changed()).isFalse();
        assertThat(result.skills().getFirst()).isEqualTo(ultimate());
    }

    @Test
    void aRatioOfAnotherStatIsNotTakenForTheChangedOne() {
        var result = SkillTextRewriter.apply(List.of(ultimate()), List.of(line("magicDamage",
                "60 + 30*(rank-1) + 0.13*magicAttack", "70 + 30*(rank-1) + 0.13*magicAttack")));

        assertThat(result.outcomes().getFirst().places()).doesNotContain(Place.DESCRIPTION);
    }

    @SuppressWarnings("unchecked")
    private static List<List<String>> rows(Skill skill) {
        var table = (Map<String, Object>) skill.effects().getFirst().metadata().get("levelTable");
        return ((List<Map<String, Object>>) table.get("rows")).stream()
                .map(row -> ((List<Object>) row.get("display_values")).stream().map(String::valueOf).toList())
                .toList();
    }
}
