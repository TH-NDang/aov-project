package com.wikiaov.community.community.internal.library.domain;

import static org.assertj.core.api.Assertions.assertThat;

import com.wikiaov.community.community.internal.library.domain.MatchFinder.Shown;
import com.wikiaov.community.tournament.RecordedMatches.Game;
import com.wikiaov.community.tournament.RecordedMatches.Match;
import com.wikiaov.community.tournament.RecordedMatches.Player;
import com.wikiaov.community.tournament.RecordedMatches.Team;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Titles and matches as they were: the APL 2025 and the Vietnamese league of 2025. */
class MatchFinderTest {
    private static final Team FW = team("Flash Wolves", "FW");
    private static final Team DCG = team("Deep Cross Gaming", "DCG");
    private static final Team EA = team("eArena", "EA");
    private static final Team SGP = team("Saigon Phantom", "SGP");
    private static final Team FL = team("Team Flash", "FL", "FPT");
    private static final Team BOX = team("Box Gaming", "BOX");
    private static final Player NAILIU = player("NaiLiu", FW);
    private static final Player ZHENZHE = player("Zhenzhe", FW);
    private static final Player SRY = player("SRY", EA);
    private static final Player KHOA = player("Khoa", SGP);
    private static final Player BANG = player("Bângg", SGP);
    private static final Player BETROC = player("BéTrọc", FL);
    private static final Player YUTAN = player("Yutan", FL);
    private static final Player MARIS = player("Maris", BOX);
    private static final UUID KILGROTH = UUID.randomUUID();
    private static final UUID MARJA = UUID.randomUUID();
    private static final UUID TORO = UUID.randomUUID();
    private static final UUID RAZ = UUID.randomUUID();
    private static final UUID MINA = UUID.randomUUID();
    private static final UUID CAESAR = UUID.randomUUID();

    private static final Match SEMI = match("APL 2025", "2025-07-19T10:00:00Z", List.of(FW, SGP),
            List.of(NAILIU, ZHENZHE, KHOA),
            Map.of(NAILIU, MARJA, ZHENZHE, RAZ, KHOA, TORO), Map.of(NAILIU, TORO, ZHENZHE, MARJA, KHOA, KILGROTH));
    private static final Match FINAL = match("APL 2025", "2025-07-20T10:00:00Z", List.of(EA, FW),
            List.of(NAILIU, ZHENZHE, SRY),
            Map.of(NAILIU, KILGROTH, ZHENZHE, MARJA, SRY, TORO), Map.of(NAILIU, MARJA, ZHENZHE, TORO, SRY, MINA),
            Map.of(NAILIU, TORO, ZHENZHE, RAZ, SRY, MARJA));

    @Test
    void theListedHeroesTellTheMatch() {
        var found = MatchFinder.find(new Shown("NAILIU KHÔNG THỂ CẢN PHÁ | GÓC NHÌN TUYỂN THỦ #17 - APL 2025", null,
                Instant.parse("2025-07-23T12:00:00Z"), listed(KILGROTH, MARJA, TORO), List.of(KILGROTH, MARJA, TORO)),
                List.of(SEMI, FINAL)).orElseThrow();

        assertThat(found.playerId()).isEqualTo(NAILIU.id());
        assertThat(found.playerName()).isEqualTo("NaiLiu");
        assertThat(found.match().seriesId()).isEqualTo(FINAL.seriesId());
        assertThat(found.match().competitionName()).isEqualTo("APL 2025");
        assertThat(found.match().games()).containsExactly(1, 2, 3);
        // The player's team stands first, whatever its side of the match.
        assertThat(found.match().teams()).extracting(PlayerMatch.PlayedTeam::shortName).containsExactly("FW", "EA");
    }

    @Test
    void anotherChannelsTitleLeadsToTheSameMatchByItsHeroAndTheOtherTeam() {
        var found = MatchFinder.find(new Shown("【選手視角】球王 ZHENZHE 降臨！神拉茲 3 打 5，FW 強踹 EA 上演驚天翻盤🔥《Garena 傳說對決》",
                null, Instant.parse("2025-07-25T06:30:03Z"), List.of(), List.of(RAZ)), List.of(SEMI, FINAL))
                .orElseThrow();

        assertThat(found.playerId()).isEqualTo(ZHENZHE.id());
        assertThat(found.match().seriesId()).isEqualTo(FINAL.seriesId());
        assertThat(found.match().games()).containsExactly(3);
    }

    @Test
    void theMatchStaysOpenWhileTwoFit() {
        // Raz was played in the semi-final and in the final, and the title names no other team.
        var found = MatchFinder.find(new Shown("ฟลิกต่อยรวบ 3 สยอง!! ส่องจอ Raz ขั้นเทพของ FW Zhenzhe เมจทีมแชมป์ #RoV",
                null, Instant.parse("2025-07-26T14:53:00Z"), List.of(), List.of(RAZ)), List.of(SEMI, FINAL))
                .orElseThrow();

        assertThat(found.playerId()).isEqualTo(ZHENZHE.id());
        assertThat(found.match()).isNull();
    }

    @Test
    void theOnlyMatchOfThePlayerIsNotTakenWithoutAnyOtherSign() {
        var found = MatchFinder.find(new Shown("【選手視角】證明一切！亞洲綠哥 NAILIU 奪 FMVP＋世界冠軍，正式封神🔥", null,
                Instant.parse("2025-07-25T10:30:00Z"), List.of(), List.of()), List.of(FINAL)).orElseThrow();

        assertThat(found.match()).isNull();
    }

    @Test
    void aListLongEnoughTellsThePlayerTheTitleLeavesOut() {
        var nobody = new Shown("SẤY TAN CHỚP CAM! | GÓC NHÌN TUYỂN THỦ #7 - APL 2025", null,
                Instant.parse("2025-07-22T12:00:00Z"), listed(KILGROTH, MARJA, TORO), List.of(KILGROTH, MARJA, TORO));
        var shorter = new Shown(nobody.title(), null, nobody.publishedAt(), listed(KILGROTH, MARJA),
                List.of(KILGROTH, MARJA));

        assertThat(MatchFinder.find(nobody, List.of(SEMI, FINAL)).orElseThrow().playerId()).isEqualTo(NAILIU.id());
        assertThat(MatchFinder.find(shorter, List.of(SEMI, FINAL))).isEmpty();
    }

    @Test
    void aMatchOutsideTheDaysBeforeTheVideoIsNotItsOwn() {
        var title = "NAILIU KHÔNG THỂ CẢN PHÁ | GÓC NHÌN TUYỂN THỦ #17 - APL 2025";
        var heroes = List.of(KILGROTH, MARJA, TORO);

        assertThat(MatchFinder.find(new Shown(title, null, Instant.parse("2025-07-20T09:00:00Z"), listed(KILGROTH,
                MARJA, TORO), heroes), List.of(FINAL))).isEmpty();
        assertThat(MatchFinder.find(new Shown(title, null, Instant.parse("2025-08-02T10:00:00Z"), listed(KILGROTH,
                MARJA, TORO), heroes), List.of(FINAL))).isEmpty();
    }

    @Test
    void heroesThePlayerDidNotUseSpeakAgainstTheLink() {
        assertThat(MatchFinder.find(new Shown("NAILIU VÀ MINA | GÓC NHÌN TUYỂN THỦ", null,
                Instant.parse("2025-07-22T12:00:00Z"), List.of(), List.of(MINA)), List.of(FINAL))).isEmpty();
    }

    @Test
    void nicknamesAreReadAsTheChannelsWriteThem() {
        var derby = match("ĐTDV 2025", "2025-10-12T10:00:00Z", List.of(FL, SGP), List.of(KHOA, BANG, BETROC, YUTAN),
                Map.of(KHOA, CAESAR, BANG, RAZ, BETROC, MINA, YUTAN, TORO));
        var after = Instant.parse("2025-10-14T12:00:00Z");

        assertThat(named("BETROC LÊN ĐỒNG! | GÓC NHÌN TUYỂN THỦ #12", MINA, after, derby)).isEqualTo("BéTrọc");
        assertThat(named("LAI BÂNG CÀN QUÉT | GÓC NHÌN TUYỂN THỦ #6", RAZ, after, derby)).isEqualTo("Bângg");
        assertThat(named("CAESAR GỌI TÊN TẤN KHOA! | GÓC NHÌN TUYỂN THỦ #15", CAESAR, after, derby)).isEqualTo("Khoa");
        // The word for a lock differs from the player Khoa by its accent alone.
        assertThat(named("Yutan bị khoá chặt | Góc nhìn tuyển thủ", TORO, after, derby)).isEqualTo("Yutan");
    }

    @Test
    void theNameRightAfterTheSeriesIsThePlayersAndTwoNamesElsewhereAreNone() {
        var derby = match("ĐTDV 2025", "2025-10-12T10:00:00Z", List.of(FL, SGP), List.of(KHOA, BETROC, YUTAN),
                Map.of(KHOA, CAESAR, BETROC, MINA, YUTAN, TORO));
        var after = Instant.parse("2025-10-14T12:00:00Z");

        var told = MatchFinder.find(new Shown("Khoa dí tới nóc - BeTroc, Yutan gục ngã | Góc nhìn tuyển thủ SGP Khoa",
                "Khoa và đồng đội gặp FPT", after, List.of(), List.of()), List.of(derby)).orElseThrow();
        assertThat(told.playerName()).isEqualTo("Khoa");
        assertThat(told.match().seriesId()).isEqualTo(derby.seriesId());
        assertThat(told.match().games()).isEmpty();

        assertThat(MatchFinder.find(new Shown("Yutan - BeTroc kết hợp hủy diệt Saigon Phantom | Góc nhìn tuyển thủ",
                null, after, List.of(), List.of()), List.of(derby))).isEmpty();
    }

    @Test
    void aTeamsNameBeforeANicknameTellsItFromAWordOfTheTitle() {
        var bom = player("Bờm", FL);
        var yue = player("Yue", DCG);
        var spring = match("ĐTDV 2024", "2024-03-16T10:00:00Z", List.of(FL, SGP), List.of(bom), Map.of(bom, RAZ));
        var gcs = match("GCS 2024", "2024-03-16T10:00:00Z", List.of(DCG, FW), List.of(yue), Map.of(yue, RAZ));
        var after = Instant.parse("2024-03-20T10:30:00Z");

        var found = MatchFinder.find(new Shown("【選手視角】BOOM！祖卡一坐直接毀滅世界！", "▎BOOM！DCG Yue 祖卡一坐直接毀滅世界！", after,
                List.of(), List.of(RAZ)), List.of(spring, gcs)).orElseThrow();
        assertThat(found.playerName()).isEqualTo("Yue");
        assertThat(found.match().seriesId()).isEqualTo(gcs.seriesId());

        var derby = match("ĐTDV 2025", "2024-03-17T10:00:00Z", List.of(FL, SGP), List.of(KHOA, YUTAN),
                Map.of(KHOA, CAESAR, YUTAN, TORO));
        assertThat(MatchFinder.find(new Shown("YUTAN BẤT LỰC TRƯỚC SGP KHOA | POV", null, after, List.of(), List.of()),
                List.of(derby)).orElseThrow().playerName()).isEqualTo("Khoa");
    }

    @Test
    void theHeroesDecideBetweenPlayersOfOneTitle() {
        var neil = player("Neil", FW);
        var yanyan = player("Yanyan", DCG);
        var duel = match("GCS 2024", "2024-09-21T10:00:00Z", List.of(FW, DCG), List.of(neil, NAILIU, yanyan),
                Map.of(neil, RAZ, NAILIU, MARJA, yanyan, TORO));
        var after = Instant.parse("2024-09-23T10:30:00Z");

        assertThat(MatchFinder.find(new Shown("NEIL 拉茲一控四，DCG YANYAN 一屁股全收光！", null, after, List.of(), List.of(RAZ)),
                List.of(duel)).orElseThrow().playerName()).isEqualTo("Neil");
        // The hero of the title is Neil's, the screen the one of the player it is tagged with.
        var tagged = MatchFinder
                .find(new Shown("NEIL 拉茲一控四，DCG YANYAN 一屁股全收光！#傳說對決 #POV #YANYAN", null, after, List.of(),
                        List.of(RAZ)), List.of(duel))
                .orElseThrow();
        assertThat(tagged.playerName()).isEqualTo("Yanyan");
        assertThat(tagged.match()).isNull();
        assertThat(MatchFinder.find(new Shown("NEIL 與 YANYAN 對決！#YANYAN", null, after, List.of(), List.of(TORO)),
                List.of(duel)).orElseThrow().match().seriesId()).isEqualTo(duel.seriesId());
        // A player who praises a teammate: the video may be about either.
        assertThat(MatchFinder.find(new Shown("綠哥出手！FW Neil 直誇 NaiLiu 你真的很強！", null, after, List.of(), List.of()),
                List.of(duel))).isEmpty();
    }

    @Test
    void theChannelsOwnTagsNameNoPlayer() {
        var gp = player("GP", FW);
        var played = match("RPL 2025", "2025-10-12T10:00:00Z", List.of(FW, EA), List.of(gp), Map.of(gp, MINA));
        var after = Instant.parse("2025-10-14T12:00:00Z");

        assertThat(MatchFinder.find(new Shown("Khoảnh khắc đỉnh cao | Góc nhìn tuyển thủ",
                "Xem ngay! #AOGW25 #GoGetIt #GP #POVv", after, List.of(), List.of()), List.of(played))).isEmpty();
        assertThat(MatchFinder.find(new Shown("Khoảnh khắc đỉnh cao | Góc nhìn tuyển thủ #GP #POVv", null, after,
                List.of(), List.of()), List.of(played))).isEmpty();
        assertThat(MatchFinder.find(new Shown("Góc nhìn tuyển thủ", "FW GP đi đường phụ", after, List.of(), List.of()),
                List.of(played)).orElseThrow().playerName()).isEqualTo("GP");
    }

    @Test
    void aTeamsShortNameCountsInCapitalsOnly() {
        var played = match("ĐTDV 2025", "2025-10-12T10:00:00Z", List.of(BOX, SGP), List.of(MARIS),
                Map.of(MARIS, CAESAR));
        var after = Instant.parse("2025-10-14T12:00:00Z");

        assertThat(MatchFinder.find(new Shown("Maris nâng cầu, SGP vỡ trận | Góc nhìn tuyển thủ", null, after,
                List.of(), List.of()), List.of(played)).orElseThrow().match()).isNotNull();
        assertThat(MatchFinder.find(new Shown("Maris nâng cầu, sgp vỡ trận | Góc nhìn tuyển thủ", null, after,
                List.of(), List.of()), List.of(played)).orElseThrow().match()).isNull();
    }

    private static String named(String title, UUID hero, Instant publishedAt, Match match) {
        return MatchFinder.find(new Shown(title, null, publishedAt, List.of(), List.of(hero)), List.of(match))
                .orElseThrow().playerName();
    }

    private static List<VideoGame> listed(UUID... heroes) {
        var games = new ArrayList<VideoGame>();
        for (var hero : heroes) {
            games.add(new VideoGame(games.size() + 1, games.size() * 70 + 15, "pick", hero));
        }
        return games;
    }

    private static Team team(String name, String... names) {
        var all = new ArrayList<>(List.of(names));
        all.addFirst(name);
        return new Team(UUID.randomUUID(), name, names[0], null, null, all);
    }

    private static Player player(String nickname, Team team) {
        return new Player(UUID.randomUUID(), nickname, team.id(), List.of(nickname));
    }

    @SafeVarargs
    private static Match match(String competition, String playedAt, List<Team> teams, List<Player> players,
            Map<Player, UUID>... games) {
        var played = new ArrayList<Game>();
        for (var game : games) {
            var heroes = new HashMap<UUID, UUID>();
            game.forEach((player, hero) -> heroes.put(player.id(), hero));
            played.add(new Game(played.size() + 1, heroes));
        }
        return new Match(UUID.randomUUID(), UUID.randomUUID(), competition, Instant.parse(playedAt), teams, players,
                played);
    }
}
