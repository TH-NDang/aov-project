package com.wikiaov.community.tournament.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

class TournamentContentJsonTest {
    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void omittedFlagsReadAsFalseInsteadOfRejectingTheRequest() {
        var game = json.readValue("{\"number\":1,\"sides\":[]}", TournamentContent.Game.class);
        var allocation = json.readValue("{\"tier\":1}", TournamentContent.EnchantmentAllocation.class);
        var slot = json.readValue("{\"slot\":1}", TournamentContent.InventorySlot.class);
        var item = json.readValue("{\"code\":\"blade\"}", TournamentContent.Reference.class);
        var step = json.readValue("{\"item\":{\"name\":\"Blade\"}}", TournamentContent.BuildStep.class);

        assertThat(item.active()).isFalse();
        assertThat(step.sold()).isFalse();
        assertThat(game.includeUnscoped()).isFalse();
        assertThat(allocation.primary()).isFalse();
        assertThat(slot.known()).isFalse();
    }

    @Test
    void aSnapshotPublishedBeforeTheDraftingFlagReadsAsNotDrafting() {
        var snapshot = json.readValue("{\"id\":\"" + java.util.UUID.randomUUID() + "\"}",
                TournamentContent.PublishedGame.class);

        assertThat(snapshot.drafting()).isFalse();
    }

    @Test
    void aSnapshotKeepsItsDraftingFlagOnlyWhileTheDraftIsUnderWay() {
        var drafting = new TournamentContent.PublishedGame(null, null, null, null, null, null, null, null, null, true,
                null);
        var done = new TournamentContent.PublishedGame(null, null, null, null, null, null, null, null, null, false,
                null);

        assertThat(json.readTree(json.writeValueAsString(drafting)).path("drafting").asBoolean()).isTrue();
        assertThat(json.readTree(json.writeValueAsString(done)).has("drafting")).isFalse();
    }

    @Test
    void aSnapshotNamesPlayersByTheirTournamentNameOnlyWhereTheyHaveOne() {
        var player = java.util.UUID.randomUUID();
        var named = new TournamentContent.PublishedGame(null, null, null, null, null, null, null, null, null, false,
                java.util.Map.of(player, "JDust"));
        var plain = new TournamentContent.PublishedGame(null, null, null, null, null, null, null, null, null, false,
                null);
        var older = json.readValue("{\"id\":\"" + java.util.UUID.randomUUID() + "\"}",
                TournamentContent.PublishedGame.class);

        assertThat(json.readTree(json.writeValueAsString(named)).path("shownNames").path(player.toString())
                .asString()).isEqualTo("JDust");
        assertThat(json.readTree(json.writeValueAsString(plain)).has("shownNames")).isFalse();
        assertThat(older.shownNames()).isEmpty();
    }

    @Test
    void aTournamentKeepsLostVideosOnlyWhenTheyAreLost() {
        var lost = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\",\"videosLost\":true}",
                TournamentContent.Tournament.class);
        var online = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\",\"videosLost\":false}",
                TournamentContent.Tournament.class);

        assertThat(lost.videosLost()).isTrue();
        assertThat(online.videosLost()).isNull();
        assertThat(json.readTree(json.writeValueAsString(online)).has("videosLost")).isFalse();
    }

    @Test
    void aTournamentIsExpectedInItsMonthsUntilItsFirstDayIsKnown() {
        var months = "\"expectedFrom\":\"2027-02\",\"expectedUntil\":\" 2027-04 \"}";
        var expected = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\"," + months,
                TournamentContent.Tournament.class);
        var dated = json.readValue(
                "{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\",\"startsOn\":\"2027-02-20\"," + months,
                TournamentContent.Tournament.class);

        assertThat(expected.expectedFrom()).isEqualTo("2027-02");
        assertThat(expected.expectedUntil()).isEqualTo("2027-04");
        assertThat(expected.listed(java.util.List.of()).expectedFrom()).isEqualTo("2027-02");
        assertThat(expected.inTier(TournamentContent.TournamentTier.A).expectedUntil()).isEqualTo("2027-04");
        assertThat(dated.expectedFrom()).isNull();
        assertThat(json.readTree(json.writeValueAsString(dated)).has("expectedUntil")).isFalse();
    }

    @Test
    void whoATournamentIsForStaysWithItAndIsLeftOutWhileNobodyHasSaid() {
        var women = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\",\"division\":\"WOMEN\"}",
                TournamentContent.Tournament.class);
        var unsaid = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\"}",
                TournamentContent.Tournament.class);

        assertThat(women.division()).isEqualTo(TournamentContent.Division.WOMEN);
        assertThat(women.listed(java.util.List.of()).division()).isEqualTo(TournamentContent.Division.WOMEN);
        assertThat(women.inTier(TournamentContent.TournamentTier.A).division())
                .isEqualTo(TournamentContent.Division.WOMEN);
        assertThat(json.readTree(json.writeValueAsString(unsaid)).has("division")).isFalse();
    }

    @Test
    void aTournamentOfAnotherGameSaysSoAndOneOfArenaOfValorSaysNothing() {
        var other = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"GLOBAL\",\"game\":\"HONOR_OF_KINGS\"}",
                TournamentContent.Tournament.class);
        var own = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\"}",
                TournamentContent.Tournament.class);

        assertThat(other.game()).isEqualTo(TournamentContent.OtherGame.HONOR_OF_KINGS);
        assertThat(other.listed(java.util.List.of()).game()).isEqualTo(TournamentContent.OtherGame.HONOR_OF_KINGS);
        assertThat(other.inTier(TournamentContent.TournamentTier.A).game())
                .isEqualTo(TournamentContent.OtherGame.HONOR_OF_KINGS);
        assertThat(json.readTree(json.writeValueAsString(own)).has("game")).isFalse();
    }

    @Test
    void aPublishedTeamKeepsItsDivision() {
        var team = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"division\":\"WOMEN\","
                + "\"formerLogos\":[{\"url\":\"https://img.example.test/old.png\"}]}", TournamentContent.Team.class);

        assertThat(team.withoutFormerLogos().formerLogos()).isEmpty();
        assertThat(team.withoutFormerLogos().division()).isEqualTo(TournamentContent.Division.WOMEN);
    }

    @Test
    void aMatchKeepsALostVideoOnlyWhenItIsLost() {
        var lost = json.readValue("{\"code\":\"c\",\"repeatPicksAllowed\":false,\"videoLost\":true}",
                TournamentContent.Series.class);
        var online = json.readValue("{\"code\":\"c\",\"repeatPicksAllowed\":false,\"videoLost\":false}",
                TournamentContent.Series.class);

        assertThat(lost.videoLost()).isTrue();
        assertThat(lost.planned("Final", null, null, null).videoLost()).isTrue();
        assertThat(online.videoLost()).isNull();
        assertThat(json.readTree(json.writeValueAsString(online)).has("videoLost")).isFalse();
    }

    @Test
    void aContestOfSinglePlayersHasNoTier() {
        var solo = json.readValue("{\"code\":\"c\",\"name\":\"N\",\"region\":\"VN\",\"competitionType\":\"SOLO\","
                + "\"tier\":\"A\",\"tierPin\":{\"tier\":\"S\",\"reason\":\"R\"}}", TournamentContent.Tournament.class);

        assertThat(solo.tier()).isEqualTo(TournamentContent.TournamentTier.UNKNOWN);
        assertThat(solo.tierPin()).isNull();
        assertThat(solo.inTier(TournamentContent.TournamentTier.D).tier())
                .isEqualTo(TournamentContent.TournamentTier.UNKNOWN);
    }

    @Test
    void explicitFlagsAreKept() {
        var game = json.readValue("{\"includeUnscoped\":true}", TournamentContent.Game.class);
        var allocation = json.readValue("{\"primary\":true}", TournamentContent.EnchantmentAllocation.class);
        var slot = json.readValue("{\"known\":true}", TournamentContent.InventorySlot.class);

        assertThat(game.includeUnscoped()).isTrue();
        assertThat(allocation.primary()).isTrue();
        assertThat(slot.known()).isTrue();
    }

    @Test
    void aParticipantWithoutABuildIsWrittenWithoutTheKeyAndReadBackAsAnEmptyList() {
        var participant = new TournamentContent.Participant(null, null, null, null, null, null, null, null, null);

        var written = json.writeValueAsString(participant);

        assertThat(json.readTree(written).has("build")).isFalse();
        assertThat(json.readValue(written, TournamentContent.Participant.class).build()).isEmpty();
    }

    @Test
    void aPlayersEndOfGameStatsAreReadBack() {
        var participant = json.readValue("""
                {"stats":{"kills":4,"deaths":0,"assists":4,"gold":7038,"damageDealt":43428,"damageTaken":22919}}""",
                TournamentContent.Participant.class);

        assertThat(participant.stats()).isEqualTo(new TournamentContent.PlayerStats(4, 0, 4, 7038, 43428, 22919));
    }

    @Test
    void aTeamWithoutStatsIsWrittenWithoutTheKey() {
        var side = new TournamentContent.GameSide(null, null, null, null);

        assertThat(json.readTree(json.writeValueAsString(side)).has("stats")).isFalse();
    }

    @Test
    void aStepOfTheFirstListsIsReadAsARoleAndASaleAndWrittenWithoutItsPlace() {
        var participant = json.readValue("""
                {"build":[{"item":{"name":"Spear"},"place":"REPLACED"},{"item":{"name":"Boots"},"place":"REPLACED"},
                {"item":{"name":"Lance"},"from":[{"name":"spear"}],"place":"KEPT"},
                {"item":{"name":"Revive"},"place":"SITUATIONAL"}]}""", TournamentContent.Participant.class);

        assertThat(participant.build()).extracting(step -> step.item().name(), TournamentContent.BuildStep::role,
                TournamentContent.BuildStep::sold, TournamentContent.BuildStep::place).containsExactly(
                        tuple("Spear", TournamentContent.BuildRole.CORE, false, null),
                        tuple("Boots", TournamentContent.BuildRole.CORE, true, null),
                        tuple("Lance", TournamentContent.BuildRole.CORE, false, null),
                        tuple("Revive", TournamentContent.BuildRole.PROTECTIVE, false, null));
        assertThat(json.writeValueAsString(participant)).doesNotContain("place");
    }

    @Test
    void aStepIsWrittenWithoutTheSalesItDidNotMakeNorASaleThatDidNotHappen() {
        var step = new TournamentContent.BuildStep(new TournamentContent.Selection(null, "Boots"), null, null, null,
                false, null);

        var written = json.readTree(json.writeValueAsString(step));

        assertThat(written.has("replaces")).isFalse();
        assertThat(written.has("sold")).isFalse();
        assertThat(written.path("role").asString()).isEqualTo("CORE");
        assertThat(written.path("from").isArray()).isTrue();
    }
}
