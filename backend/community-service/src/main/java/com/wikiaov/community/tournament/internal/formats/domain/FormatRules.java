package com.wikiaov.community.tournament.internal.formats.domain;

import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan.Stage;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionRules;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** What a shared format must hold, by the same stage rules a tournament's plan follows. */
public final class FormatRules {
    public static final int MAX_NAME = 200;
    public static final int MAX_NOTE = 2000;

    private FormatRules() {
    }

    /** Throws {@link IllegalArgumentException} naming the first rule the format breaks. */
    public static void check(@Nullable String name, @Nullable String note, @Nullable List<FormatStage> stages) {
        if (name == null || name.isBlank() || name.strip().length() > MAX_NAME) {
            throw new IllegalArgumentException("A format needs a name of at most " + MAX_NAME + " characters.");
        }
        if (note != null && note.strip().length() > MAX_NOTE) {
            throw new IllegalArgumentException("The note must not exceed " + MAX_NOTE + " characters.");
        }
        if (stages == null || stages.isEmpty() || stages.stream().anyMatch(stage -> stage == null)) {
            throw new IllegalArgumentException("A format needs at least one stage.");
        }
        CompetitionRules.validate(new CompetitionPlan("", "", null, null, "", "", "", "", null, null,
                stages.stream().map(FormatStage::stage).toList(), null, null, null, null));
    }

    /**
     * Whether a tournament's stages carry exactly the format's rules, stage by stage in playing order. Names and codes
     * are the tournament's own, since its matches are filed under them.
     */
    public static boolean same(List<FormatStage> format, List<Stage> stages) {
        return format.stream().map(FormatStage::rules).toList()
                .equals(stages.stream().map(stage -> FormatStage.of(stage).rules()).toList());
    }
}
