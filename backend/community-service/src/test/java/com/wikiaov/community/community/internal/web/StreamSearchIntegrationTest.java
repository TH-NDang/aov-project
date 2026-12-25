package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * The public search of Stream on the server: teams, players and people of published competitions, published pages and
 * published posts, found without accents, word by word in any order, the closest match first.
 */
@CommunityApplicationTest
class StreamSearchIntegrationTest {
    private static final String EDITOR = "search-editor";
    private static final String[] WRITER = {"tournament:read", "tournament:write", "tournament:publish"};

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;

    private ApiCalls api;

    @BeforeEach
    void calls() {
        api = new ApiCalls(mvc, json);
    }

    @Test
    void aSearchIsFoldedReadWordByWordAndRankedByHowCloseItIs() {
        assertThat(rank("gau", "GAU")).isZero();
        assertThat(rank("Gấu", "Gau")).isZero();
        assertThat(rank("gau", "The Gaurdian")).isEqualTo(2);
        assertThat(rank("lai bang", "BANGG", "Lai Bâng")).isZero();
        assertThat(rank("ĐTDV", "dtdv 2025")).isEqualTo(1);
        assertThat(rank("phantom saigon", "Saigon Phantom")).isEqualTo(3);
        assertThat(rank("laibang", "BANGG", "Lai Bâng")).isEqualTo(4);
        assertThat(rank("sai gon phantom", "Saigon Phantom")).isEqualTo(4);
        assertThat(rank("saigon fantom", "Saigon Phantom")).isEqualTo(5);
        assertThat(rank("talen", "Talon Esports")).isEqualTo(5);
        assertThat(rank("fl", "Team Flash", "FL")).isZero();
        assertThat(rank("flash", "Team Flash", "FL")).isEqualTo(2);
        assertThat(rank("", "Talon Esports")).isZero();
    }

    @Test
    void aShortWordOrAnotherNameFindsNothing() {
        assertThat(rank("và", "Mai Vàng")).isEqualTo(6);
        assertThat(rank("va", "Arena of Valor World Cup")).isEqualTo(6);
        assertThat(rank("flash saigon", "Saigon Phantom")).isEqualTo(6);
        assertThat(rank("esports flash", "Talon Esports")).isEqualTo(6);
        assertThat(rank("%", "50% off")).isEqualTo(6);
    }

    @Test
    void participantsAreFoundWithoutAccentsInAnyOrderAndTheClosestNameFirst() throws Exception {
        String marker = marker();
        String wolves = team(Map.of("name", "Wanin Flash " + marker + " Wolves"));
        String flash = team(Map.of("name", "Team Flash " + marker, "shortName", "FL " + marker));
        String phantom = team(Map.of("name", "Saigon Phantom " + marker, "shortName", "SGP " + marker));
        String player = record("players", Map.of("nickname", "BANGG" + marker, "aliases",
                List.of("Lai Bâng " + marker)));
        String older = tournament("Older cup", "2026-08-29");
        String newer = tournament("Newer cup", "2026-12-03");
        api.send(as(post(ADMIN + "/roster-memberships"), EDITOR, WRITER), Map.of("content", Map.of("tournamentId",
                newer, "teamId", phantom, "playerId", player, "lane", "MID", "status", "ACTIVE")), 200);
        publish(older, List.of(flash, phantom));
        publish(newer, List.of(wolves, phantom));

        assertThat(participants("TEAM", "flash " + marker)).containsExactly("Team Flash " + marker,
                "Wanin Flash " + marker + " Wolves");
        assertThat(participants("TEAM", marker + " phantom saigon")).containsExactly("Saigon Phantom " + marker);
        assertThat(participants("TEAM", "sai gon phantom " + marker)).containsExactly("Saigon Phantom " + marker);
        assertThat(participants("TEAM", "saigon fantom " + marker)).containsExactly("Saigon Phantom " + marker);
        assertThat(participants("TEAM", "sgp " + marker)).containsExactly("Saigon Phantom " + marker);
        assertThat(participants("PLAYER", "lai bang " + marker)).containsExactly("BANGG" + marker);
        assertThat(participants("PLAYER", "LAI BÂNG " + marker)).containsExactly("BANGG" + marker);
        assertThat(participants("PLAYER", "laibang " + marker)).containsExactly("BANGG" + marker);
        assertThat(api.send(get(ROOT + "/competitions/participants").param("kind", "TEAM")
                .param("q", "flash " + marker).param("size", "1"), null, 200).path("totalElements").asInt())
                .isEqualTo(2);
    }

    @Test
    void publishedPagesAreFoundByTheirPublishedNameWithoutAccents() throws Exception {
        String marker = marker();
        var page = api.send(as(post(ADMIN + "/pages"), EDITOR, WRITER), Map.of("kind", "ORGANIZATION", "code",
                "search-" + marker, "content", organization("Liên Quân Gấu " + marker)), 200);
        String id = page.path("id").asString();
        var published = api.send(as(post(ADMIN + "/pages/" + id + "/publish"), EDITOR, WRITER),
                Map.of("version", page.path("version").asLong()), 200);
        api.send(as(put(ADMIN + "/pages/" + id), EDITOR, WRITER), Map.of("version", published.path("version")
                .asLong(), "content", organization("Draft only " + marker)), 200);

        assertThat(pages("lien quan gau " + marker)).containsExactly(id);
        assertThat(pages(marker + " gấu")).containsExactly(id);
        assertThat(pages("draft only " + marker)).isEmpty();
    }

    @Test
    void postsAreFoundByEveryWordOfTheirTitleAndTextTheClosestFirst() throws Exception {
        String marker = marker();
        String scattered = written(
                Map.of("body", "Kết quả trận " + marker + " hôm nay, lịch tuần sau", "publish", true));
        String titled = written(Map.of("kind", "NEWS", "title", "Lịch thi đấu " + marker, "body", "Chung kết",
                "publish", true));
        String draft = written(Map.of("body", "Lịch thi đấu " + marker, "publish", false));

        assertThat(posts("lich thi dau " + marker)).containsExactly(titled);
        assertThat(posts(marker + " lịch")).containsExactly(titled, scattered);
        assertThat(posts("chung ket " + marker)).containsExactly(titled);
        assertThat(posts("ket qua " + marker)).containsExactly(scattered);
        assertThat(posts(marker)).doesNotContain(draft);
    }

    /** The rank V065 gives {@code query} against the names of one record. */
    private int rank(String query, String... names) {
        Integer rank = jdbc.queryForObject(
                "SELECT tournament.search_rank(tournament.search_key(?), tournament.search_names(string_to_array(?, '|')))",
                Integer.class, query, String.join("|", names));
        return rank == null ? -1 : rank;
    }

    /** A word no other test writes, so that each search reads this test's records only. */
    private static String marker() {
        return "m" + UUID.randomUUID().toString().replace("-", "").substring(0, 10);
    }

    private String team(Map<String, Object> content) throws Exception {
        return record("teams", content);
    }

    private String record(String kind, Map<String, Object> fields) throws Exception {
        var content = new HashMap<>(fields);
        content.put("code", kind + "-" + UUID.randomUUID());
        return api.send(as(post(ADMIN + "/" + kind), EDITOR, WRITER), Map.of("content", content), 200).path("id")
                .asString();
    }

    private String tournament(String name, String startsOn) throws Exception {
        return record("tournaments", Map.of("name", name, "region", "VN", "startsOn", startsOn));
    }

    /** Publishes the competition of {@code tournament} between {@code teams}. */
    private void publish(String tournament, List<String> teams) throws Exception {
        var plan = Map.of("sourceUrl", "https://example.com/rules",
                "entrants", teams.stream().map(team -> Map.of("teamId", team)).toList(),
                "stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5, "legs",
                        1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        var saved = api.send(as(put(ADMIN + "/competitions/" + tournament), EDITOR, WRITER),
                Map.of("version", 0, "content", plan), 200);
        api.send(as(post(ADMIN + "/competitions/" + tournament + "/publish"), EDITOR, WRITER),
                Map.of("version", saved.path("version").asLong()), 200);
    }

    private List<String> participants(String kind, String query) throws Exception {
        return field(api.send(get(ROOT + "/competitions/participants").param("kind", kind).param("q", query), null,
                200), "name");
    }

    private static Map<String, Object> organization(String name) {
        return Map.of("name", name, "sources", List.of(Map.of("label", "Official", "url", "https://example.com")));
    }

    private List<String> pages(String query) throws Exception {
        return field(api.send(get(ROOT + "/pages").param("q", query), null, 200), "id");
    }

    private String written(Map<String, Object> body) throws Exception {
        return api.send(as(post(ROOT + "/me/posts"), "search-author"), body, 200).path("id").asString();
    }

    private List<String> posts(String query) throws Exception {
        var ids = new ArrayList<String>();
        for (JsonNode item : api.send(get(ROOT + "/posts").param("q", query), null, 200).path("items")) {
            ids.add(item.path("post").path("id").asString());
        }
        return ids;
    }

    private static List<String> field(JsonNode slice, String name) {
        var values = new ArrayList<String>();
        for (JsonNode item : slice.path("items")) {
            values.add(item.path(name).asString());
        }
        return values;
    }
}
