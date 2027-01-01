package com.wikiaov.community.tournament.internal.planning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

class CompetitionCardTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 24);
    private static final UUID SAIGON = UUID.randomUUID();
    private static final UUID FLASH = UUID.randomUUID();
    private static final UUID BOX = UUID.randomUUID();
    private static final String MATCHES = """
        [{"key":"g1","stageCode":"GROUP","scheduledAt":"2024-05-01T10:00:00Z",
          "a":{"type":"TEAM","teamId":"%1$s"},"b":{"type":"TEAM","teamId":"%3$s"}},
         {"key":"final","stageCode":"PLAYOFFS","scheduledAt":"2024-06-01T10:00:00Z",
          "a":{"type":"TEAM","teamId":"%1$s"},"b":{"type":"TEAM","teamId":"%2$s"}}]
        """.formatted(SAIGON, FLASH, BOX);

    /** The snapshots here leave out what they are not about. */
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
            .build();

    @Test
    void aCompetitionJustOverKeepsItsScheduleAndItsTeams() {
        var card = CompetitionCard.of(snapshot("2026-11-09", "\"status\":\"FINISHED\""), TODAY);

        assertThat(card.plan().matches()).hasSize(2);
        assertThat(card.resolved()).hasSize(2);
        assertThat(card.plan().entrants()).hasSize(3);
        assertThat(card.teams()).containsOnlyKeys(SAIGON, FLASH, BOX);
        assertThat(card.tournament().note()).isNull();
    }

    @Test
    void oneAnEditorStillMarksAsOnIsNotOver() {
        var card = CompetitionCard.of(snapshot("2024-06-01", "\"status\":\"ONGOING\""), TODAY);

        assertThat(card.plan().matches()).hasSize(2);
    }

    @Test
    void oneLongOverKeepsTheFirstFourPlacesOfItsFinalTable() {
        var card = CompetitionCard.of(snapshot("2024-06-01", """
            "placements":[{"place":"1","teamId":"%s","teamName":"Saigon"},{"place":" 3-4 ","teamName":"Flash"},
                          {"place":"5-8","teamId":"%s","teamName":"Box"},{"place":"12","teamName":"Box"}]"""
                .formatted(SAIGON, BOX)), TODAY);

        assertThat(card.tournament().placements()).extracting("teamName").containsExactly("Saigon", "Flash");
        assertThat(card.teams()).containsOnlyKeys(SAIGON, FLASH);
        assertThat(card.plan().matches()).isEmpty();
        assertThat(card.plan().stages()).isEmpty();
        assertThat(card.plan().timezone()).isEqualTo("Asia/Bangkok");
        assertThat(card.resolved()).isEmpty();
    }

    @Test
    void withoutAChampionOnRecordItKeepsTheBracketPlayedLast() {
        var card = CompetitionCard.of(snapshot("2024-06-01", "\"status\":\"FINISHED\""), TODAY);

        assertThat(card.plan().stages()).extracting("code").containsExactly("PLAYOFFS");
        assertThat(card.plan().matches()).extracting("key").containsExactly("final");
        assertThat(card.resolved()).extracting("key").containsExactly("final");
        assertThat(card.teams()).containsOnlyKeys(SAIGON, FLASH);
    }

    @Test
    void aResultTypedByHandKeepsTheBracketThatPlacesTheOthers() {
        var card = CompetitionCard.of(snapshot("2024-06-01", """
            "result":{"winnerName":"Box","runnerUpName":"FLA"}"""), TODAY);

        assertThat(card.plan().matches()).extracting("key").containsExactly("final");
        assertThat(card.teams()).containsOnlyKeys(BOX, FLASH, SAIGON);
    }

    @Test
    void aQualifierHasNoChampionByItsBracket() {
        var card = CompetitionCard.of(snapshot("2024-06-01", "\"competitionType\":\"QUALIFIER\""), TODAY);

        assertThat(card.plan().matches()).isEmpty();
        assertThat(card.teams()).isEmpty();
    }

    private CompetitionSnapshot snapshot(String endsOn, String more) {
        return json.readValue("""
            {"tournament":{"code":"cup","name":"Cup","note":"A note","startsOn":"2024-05-01","endsOn":"%s",%s},
             "plan":{"circuit":"AOG","timezone":"Asia/Bangkok",
               "entrants":[{"teamId":"%s"},{"teamId":"%s"},{"teamId":"%s"}],
               "stages":[{"code":"PLAYOFFS","format":"SINGLE_ELIMINATION"},{"code":"GROUP","format":"ROUND_ROBIN"}],
               "matches":%s},
             "teams":{"%3$s":{"name":"Saigon","shortName":"SGP"},"%4$s":{"name":"Flash","shortName":"FLA"},
                      "%5$s":{"name":"Box","shortName":"BOX"}},
             "resolved":[{"key":"g1","teamAId":"%3$s","teamBId":"%5$s","scoreA":2,"scoreB":0,"consistent":true},
                         {"key":"final","teamAId":"%3$s","teamBId":"%4$s","scoreA":4,"scoreB":1,"consistent":true}]}
            """.formatted(endsOn, more, SAIGON, FLASH, BOX, MATCHES), CompetitionSnapshot.class);
    }
}
