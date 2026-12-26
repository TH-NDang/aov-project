package com.wikiaov.gamemode.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.wikiaov.gamemode.internal.domain.MapGuideContent.MapObject;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Section;
import com.wikiaov.gamemode.internal.domain.OutdatedWordings.Outdated;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class OutdatedWordingsTest {
    private static final String WALKS = "Lính trực chỉ nhà chính.";
    private static final String REWARD = "Hạ giúp tướng nhận được vàng.";
    private static final Map<String, Map<String, String>> WORDS = Map.of(
            WALKS, Map.of("vi-VN", "Lính đi thẳng tới nhà chính.", "en-US", "Minions march on the base."),
            REWARD, Map.of("vi-VN", "Nhận vàng."));

    private static final MapGuideContent PUBLISHED = map(WORDS, object("tru-trong", WALKS, REWARD),
            object("linh", "Máu khá cao.", REWARD));

    @Test
    void asksAgainForAWordingOnceTheGameChangesTheText() {
        var draft = map(WORDS, object("tru-trong", "Lính trực chỉ trụ giữa.", REWARD),
                object("linh", "Máu khá cao.", REWARD));

        assertThat(OutdatedWordings.between(PUBLISHED, draft)).containsExactly(new Outdated(
                "objects[0].sections[0].body", "Lính trực chỉ trụ giữa.", WALKS, "Lính đi thẳng tới nhà chính."));
        assertThat(ModeTexts.inLocale(draft, "vi-VN").objects().getFirst().sections().getFirst().body())
                .isEqualTo("Lính trực chỉ trụ giữa.");
    }

    @Test
    void isDoneOnceTheNewTextHasAWording() {
        var draft = map(Map.of("Lính trực chỉ trụ giữa.", Map.of("vi-VN", "Lính đi thẳng tới trụ giữa."), REWARD,
                WORDS.get(REWARD)), object("tru-trong", "Lính trực chỉ trụ giữa.", REWARD));

        assertThat(OutdatedWordings.between(PUBLISHED, draft)).isEmpty();
    }

    @Test
    void followsAThingThatMovedAndIsNotMisledByANewParagraph() {
        var moved = map(WORDS, object("linh", "Máu khá cao.", REWARD),
                object("tru-trong", "Lính trực chỉ trụ giữa.", REWARD));
        var longer = map(WORDS, object("tru-trong", "Đoạn mới thêm.", WALKS, REWARD), object("linh", REWARD));

        assertThat(OutdatedWordings.between(PUBLISHED, moved)).extracting(Outdated::path, Outdated::before)
                .containsExactly(tuple("objects[1].sections[0].body", WALKS));
        assertThat(OutdatedWordings.between(PUBLISHED, longer)).isEmpty();
    }

    @Test
    void seesATextThatChangesInOneOfTheThingsThatShareIt() {
        var draft = map(WORDS, object("tru-trong", WALKS, REWARD),
                object("linh", "Máu khá cao.", "Hạ giúp tướng nhận được 20 vàng."));

        assertThat(OutdatedWordings.between(PUBLISHED, draft)).extracting(Outdated::path)
                .containsExactly("objects[1].sections[1].body");
    }

    @Test
    void leavesTextsAloneThatNeverHadAWordingOrAreGone() {
        assertThat(OutdatedWordings.between(PUBLISHED,
                map(WORDS, object("tru-trong", WALKS, REWARD), object("linh", "Máu cao.", REWARD)))).isEmpty();
        assertThat(OutdatedWordings.between(PUBLISHED,
                map(WORDS, object("linh", "Máu khá cao.", REWARD), object("nha-chinh", "Một câu khác.")))).isEmpty();
    }

    private static MapGuideContent map(Map<String, Map<String, String>> translations, MapObject... objects) {
        return new MapGuideContent("Bản đồ", null, null, null, List.of(objects), null, null, null, null, null, null,
                translations);
    }

    private static MapObject object(String code, String... bodies) {
        return new MapObject(code, code, "STRUCTURE", "TOWER", null, null, null, null, null, null, null, null, null,
                Arrays.stream(bodies).map(body -> new Section("Giới thiệu", body)).toList(), null, null, null);
    }
}
