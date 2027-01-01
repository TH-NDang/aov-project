package com.wikiaov.community.tournament.internal.planning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Division;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionScene.Source;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

class CompetitionSceneTest {
    private static final UUID LEAGUE = UUID.randomUUID();
    private static final UUID WORLDS = UUID.randomUUID();
    private static final UUID BURIRAM = UUID.randomUUID();
    private static final UUID SAIGON = UUID.randomUUID();
    private static final UUID NUNU = UUID.randomUUID();
    private static final UUID LEFT = UUID.randomUUID();
    private static final UUID SUMMER = UUID.randomUUID();
    private static final UUID COACH = UUID.randomUUID();
    private static final UUID CASTER = UUID.randomUUID();

    /** The snapshots here leave out what they are not about. */
    private final JsonMapper json = JsonMapper.builder().disable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES)
            .build();

    @Test
    void aTeamHasThePeopleOfItsNewestRosterOnly() {
        var scene = CompetitionScene.of(List.of(league(), worlds()));

        var buriram = scene.teams().getFirst();
        assertThat(buriram.id()).isEqualTo(BURIRAM);
        assertThat(buriram.name()).isEqualTo("Buriram United Esports");
        assertThat(buriram.region()).isEqualTo(CompetitiveRegion.TH);
        assertThat(buriram.division()).isEqualTo(Division.MEN);
        assertThat(scene.teams().getLast().division()).isNull();
        assertThat(buriram.competitionId()).isEqualTo(WORLDS);
        assertThat(buriram.rosterOf()).isEqualTo(WORLDS);
        assertThat(buriram.players()).extracting("name").containsExactly("NuNu", "Summer");
        assertThat(buriram.players().getFirst().captain()).isTrue();
        assertThat(buriram.staff()).extracting("name").containsExactly("TaoX");
    }

    @Test
    void aTeamItsNewestCompetitionListsNobodyForKeepsAnEarlierRoster() {
        var scene = CompetitionScene.of(List.of(league(), worlds()));

        var saigon = scene.teams().getLast();
        assertThat(saigon.competitionId()).isEqualTo(WORLDS);
        assertThat(saigon.place()).isEqualTo("5-6");
        assertThat(saigon.rosterOf()).isEqualTo(LEAGUE);
        assertThat(saigon.players()).extracting("name").containsExactly("Fish");
    }

    @Test
    void theVoicesAreCountedOnceWithAllTheyDo() {
        var scene = CompetitionScene.of(List.of(league(), worlds()));

        assertThat(scene.voices()).hasSize(1);
        assertThat(scene.voices().getFirst().roles()).containsExactly("CASTER", "HOST");
        assertThat(scene.voices().getFirst().competitionId()).isEqualTo(WORLDS);
    }

    @Test
    void aVoiceIsOfTheRegionOfItsNewestDomesticCompetitionWhoeverHostsALaterInternationalOne() {
        var scene = CompetitionScene.of(List.of(league(), worlds()));

        assertThat(scene.voices().getFirst().region()).isEqualTo(CompetitiveRegion.VN);
        assertThat(CompetitionScene.of(List.of(worlds())).voices().getFirst().region()).isNull();
    }

    private Source league() {
        return source(LEAGUE, """
            {"tournament":{"name":"League","startsOn":"2026-08-01",
               "broadcast":[{"pageId":"%5$s","role":"HOST"}]},
             "circuit":{"id":"%3$s","code":"aog","name":"Arena of Glory","published":true,"region":"VN"},
             "plan":{"entrants":[{"teamId":"%1$s"},{"teamId":"%2$s"}]},
             "teams":{"%1$s":{"name":"Buriram"},"%2$s":{"name":"Saigon","country":"VN"}},
             "players":{"%3$s":{"nickname":"Left"},"%4$s":{"nickname":"Fish"}},
             "people":{"%5$s":{"id":"%5$s","name":"Namsensei","published":true}},
             "series":{},
             "rosters":[{"teamId":"%1$s","playerId":"%3$s","lane":"MID","status":"ACTIVE"},
                        {"teamId":"%2$s","playerId":"%4$s","lane":"MID","status":"ACTIVE"}]}
            """.formatted(BURIRAM, SAIGON, LEFT, UUID.randomUUID(), CASTER));
    }

    private Source worlds() {
        return source(WORLDS, """
            {"tournament":{"name":"Worlds","region":"TH","startsOn":"2026-12-03",
               "placements":[{"place":"5-6","teamName":"Saigon"}],
               "staff":[{"teamId":"%1$s","pageId":"%5$s","role":"COACH"}]},
             "circuit":{"id":"%7$s","code":"aic","name":"International Championship","published":true},
             "plan":{"entrants":[{"teamId":"%1$s"},{"teamId":"%2$s"},{"teamId":"%7$s","status":"WITHDRAWN"}]},
             "teams":{"%1$s":{"name":"Buriram United Esports","country":"TH","division":"MEN"},
                      "%2$s":{"name":"Saigon","country":"VN"},
                      "%7$s":{"name":"Withdrawn"}},
             "players":{"%3$s":{"nickname":"NuNu"},"%4$s":{"nickname":"Summer"}},
             "people":{"%5$s":{"id":"%5$s","name":"TaoX","published":true},
                       "%6$s":{"id":"%6$s","name":"Namsensei","published":true}},
             "series":{"%7$s":{"broadcast":[{"pageId":"%6$s","role":"CASTER"}]}},
             "rosters":[{"teamId":"%1$s","playerId":"%4$s","status":"SUBSTITUTE"},
                        {"teamId":"%1$s","playerId":"%3$s","lane":"MID","status":"ACTIVE","captain":true}]}
            """.formatted(BURIRAM, SAIGON, NUNU, SUMMER, COACH, CASTER, UUID.randomUUID()));
    }

    private Source source(UUID id, String content) {
        return new Source(id, json.readValue(content, CompetitionSnapshot.class));
    }
}
