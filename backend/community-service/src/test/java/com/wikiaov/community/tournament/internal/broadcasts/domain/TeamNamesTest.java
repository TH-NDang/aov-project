package com.wikiaov.community.tournament.internal.broadcasts.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNames.Team;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class TeamNamesTest {
    static final UUID BME = UUID.randomUUID();
    static final UUID BMG = UUID.randomUUID();
    static final UUID SLX = UUID.randomUUID();
    static final UUID ANK = UUID.randomUUID();
    static final UUID DCG = UUID.randomUUID();
    static final UUID ONE = UUID.randomUUID();
    static final UUID BRU = UUID.randomUUID();
    static final UUID SGP = UUID.randomUUID();
    static final UUID FPL = UUID.randomUUID();
    static final UUID TEN = UUID.randomUUID();
    static final UUID FW = UUID.randomUUID();

    static final TeamNames AIC = TeamNames.of(List.of(
            new Team(BME, "BOOM Esports", "BME", "boom-esports", List.of("boom vn")),
            new Team(BMG, "BanMei Gaming", "BMG", "banmei-gaming", List.of("bmg")),
            new Team(SLX, "solyx", null, "solyx", List.of()),
            new Team(ANK, "ANK Gaming", "ANK", "ank-gaming", List.of("ank")),
            new Team(DCG, "Deep Cross Gaming", "DCG", "deep-cross-gaming", List.of("dcg")),
            new Team(ONE, "ONE Team", "ONE", "one-team", List.of("one", "one team esports")),
            new Team(BRU, "Buriram United Esports", "BRU", "buriram-united-esports", List.of("buriram united")),
            new Team(SGP, "Saigon Phantom", "SGP", "saigon-phantom", List.of("sp", "swp")),
            new Team(FPL, "FPT Polytechnic", "FPL", "fpt-polytechnic", List.of("fpl")),
            new Team(TEN, "Tenacity", "TEN", "tenacity", List.of()),
            new Team(FW, "WANIN Flash Wolves", "FW", "flash-wolves", List.of("flash wolves"))));

    @Test
    void shortAndWholeNamesInAnyCase() {
        assertThat(AIC.find("BME")).contains(BME);
        assertThat(AIC.find("BOOM ESPORTS")).contains(BME);
        assertThat(AIC.find("BANMEI GAMING")).contains(BMG);
        assertThat(AIC.find("BURIRAM UNITED ESPORTS")).contains(BRU);
        assertThat(AIC.find("FPT POLYTECHNIC")).contains(FPL);
        assertThat(AIC.find("Flash Wolves")).contains(FW);
    }

    @Test
    void sponsorsAndTailsAroundAName() {
        assertThat(AIC.find("RELOVE DEEP CROSS GAMING")).contains(DCG);
        assertThat(AIC.find("CATHAY ONE TEAM")).contains(ONE);
        assertThat(AIC.find("SOLYX ESPORTS")).contains(SLX);
    }

    @Test
    void aShorthandOfTheChannelsOwnWhenOnlyOneTeamFits() {
        assertThat(AIC.find("SLX")).contains(SLX);
        assertThat(AIC.find("XYZ")).isEmpty();
        assertThat(AIC.find("")).isEmpty();
    }
}
