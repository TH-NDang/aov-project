package com.wikiaov.gamemode.internal.web;

import static com.wikiaov.PublicSlugTables.context;
import static com.wikiaov.PublicSlugTables.locale;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.PublicSlugTables;
import com.wikiaov.SeaweedFsTestConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.gamemode.internal.slug.application.GameModeSlugs;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/** Per-locale public slugs of game modes (V093): the code in Vietnamese, the English name once a mode has one. */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, SeaweedFsTestConfiguration.class})
@ActiveProfiles("test")
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class GameModeSlugsIntegrationTest {
    private static final String ADMIN = "/api/wiki/v1/admin/game-modes";

    @Autowired
    MockMvc mvc;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    JsonMapper json;
    @Autowired
    GameModeSlugs modeSlugs;
    private PublicSlugTables tables;

    @BeforeEach
    void cleanUp() {
        jdbc.sql("TRUNCATE gamemode.lineup_like, gamemode.community_lineup, gamemode.auto_chess_revision, "
                + "gamemode.map_guide_revision, gamemode.game_mode_revision, gamemode.game_mode_slug, "
                + "gamemode.game_mode").update();
        tables = new PublicSlugTables(jdbc);
    }

    @Test
    void publishingAModeGivesItsCodeInVietnameseOnlyAndADraftGetsNoSlug() throws Exception {
        long fills = tables.audits("GAME_MODE_SLUGS_FILLED");
        var draft = create("co-lien-quan");
        UUID id = UUID.fromString(draft.get("id").toString());
        assertThat(slugRows(id)).isEmpty();

        publish(draft);

        assertThat(slugRows(id)).containsExactly(List.of("vi-VN", "co-lien-quan", true));
        assertThat(tables.audits("GAME_MODE_SLUGS_FILLED") - fills).isEqualTo(1);
        var view = send(get(ADMIN + "/" + id + "/slugs"), null, publisher(), 200);
        assertThat((List<Map<String, Object>>) view.get("entries")).extracting(entry -> entry.get("locale"),
                entry -> entry.get("current")).containsExactly(tuple("vi-VN", "co-lien-quan"), tuple("en-US", null));
    }

    @Test
    void anEnglishNameGivesTheModeItsEnglishSlug() throws Exception {
        var draft = create("co-lien-quan");
        UUID id = UUID.fromString(draft.get("id").toString());

        publish(draft, """
                {"Cờ Liên quân": {"en-US": "Carano Chess"}}
                """);

        assertThat(slugRows(id)).containsExactlyInAnyOrder(List.of("vi-VN", "co-lien-quan", true),
                List.of("en-US", "carano-chess", true));
    }

    @Test
    void anEnglishNameThatRepeatsTheVietnameseOneGivesNoSlug() throws Exception {
        var draft = create("co-lien-quan");

        publish(draft, """
                {"Cờ Liên quân": {"en-US": "Cờ Liên quân"}}
                """);

        assertThat(slugRows(UUID.fromString(draft.get("id").toString())))
                .containsExactly(List.of("vi-VN", "co-lien-quan", true));
    }

    @Test
    void aStoredSlugIsNeverDeletedOrRewritten() throws Exception {
        UUID id = published("co-lien-quan");

        assertThatThrownBy(() -> jdbc.sql("DELETE FROM gamemode.game_mode_slug WHERE owner_id=?").param(id).update())
                .hasMessageContaining("never deleted");
        assertThatThrownBy(() -> jdbc.sql("UPDATE gamemode.game_mode_slug SET slug='other' WHERE owner_id=?")
                .param(id).update()).hasMessageContaining("retired or revived");
    }

    @Test
    void anEditorGivesAModeAnEnglishSlugAndAnotherModesCodeIsRefused() throws Exception {
        UUID chess = published("co-lien-quan");
        published("dau-truong");
        long epoch = tables.epoch();

        var changed = send(put(ADMIN + "/" + chess + "/slugs/en-US"), Map.of("slug", "auto-chess"), publisher(), 200);

        assertThat(locale(changed, "en-US")).containsEntry("current", "auto-chess");
        assertThat(tables.epoch()).isGreaterThan(epoch);
        assertThat(context(send(put(ADMIN + "/" + chess + "/slugs/en-US"), Map.of("slug", "dau-truong"),
                publisher(), 409), "GAME_MODE_SLUG_TAKEN")).containsEntry("takenBy", "dau-truong");
        assertThat(context(send(put(ADMIN + "/" + chess + "/slugs/vi-VN"), Map.of("slug", "Co Lien Quan"),
                publisher(), 400), "GAME_MODE_SLUG_INVALID")).containsEntry("violation", "INVALID");
        assertThat(send(put(ADMIN + "/" + chess + "/slugs/th-TH"), Map.of("slug", "auto-chess"), publisher(), 422))
                .containsEntry("code", "GAME_MODE_INVALID_CONTENT");
        send(put(ADMIN + "/" + chess + "/slugs/en-US"), Map.of("slug", "chess"), editor(), 403);
        assertThat(send(put(ADMIN + "/" + UUID.randomUUID() + "/slugs/vi-VN"), Map.of("slug", "x"), publisher(), 404))
                .containsEntry("code", "GAME_MODE_NOT_FOUND");
    }

    @Test
    void aNewModeMayNotTakeAnotherModesSlugAsItsCode() throws Exception {
        UUID chess = published("co-lien-quan");
        send(put(ADMIN + "/" + chess + "/slugs/en-US"), Map.of("slug", "auto-chess"), publisher(), 200);

        assertThat(send(post(ADMIN), Map.of("code", "auto-chess", "name", "Cờ nhanh", "group", "ENTERTAINMENT"),
                editor(), 409)).containsEntry("code", "GAME_MODE_CODE_TAKEN");
    }

    @Test
    void theStartupFillStoresWhatIsMissingOnceAndThenChangesNothing() throws Exception {
        UUID chess = published("co-lien-quan");
        create("dau-truong");
        // A database from before the slugs: TRUNCATE skips the guard, which only rejects row deletes.
        jdbc.sql("TRUNCATE gamemode.game_mode_slug").update();
        long epoch = tables.epoch();

        assertThat(modeSlugs.ensureMissingForAll()).isOne();
        assertThat(tables.epoch()).isEqualTo(epoch + 1);
        assertThat(modeSlugs.ensureMissingForAll()).isZero();
        assertThat(tables.epoch()).isEqualTo(epoch + 1);
        assertThat(slugRows(chess)).containsExactly(List.of("vi-VN", "co-lien-quan", true));
    }

    private UUID published(String code) throws Exception {
        var draft = create(code);
        publish(draft);
        return UUID.fromString(draft.get("id").toString());
    }

    private Map<String, Object> create(String code) throws Exception {
        var body = Map.of("code", code, "name", "Chế độ " + code, "group", "ENTERTAINMENT");
        return send(post(ADMIN), body, editor(), 201);
    }

    private void publish(Map<String, Object> mode) throws Exception {
        publish(mode, "{}");
    }

    private void publish(Map<String, Object> mode, String translations) throws Exception {
        String draft = ((Map<String, Object>) mode.get("revision")).get("id").toString();
        String path = ADMIN + "/" + mode.get("id") + "/drafts/" + draft;
        send(put(path), json.readValue("""
                {"expectedVersion": 1, "content": {"name": "Cờ Liên quân", "group": "ENTERTAINMENT",
                 "playersLabel": "8 người", "duration": {"minMinutes": 20, "maxMinutes": 30},
                 "availability": {"status": "LIMITED", "gameLabel": null}, "guideKind": "NONE",
                 "rules": [{"group": "Quy trình cơ bản", "title": "Lối chơi",
                            "body": "- Hạng 1~4 tính là thắng"}],
                 "translations": %s}}
                """.formatted(translations), Map.class), editor(), 200);
        send(post(path + "/publish"), Map.of("expectedVersion", 2), publisher(), 200);
    }

    private List<List<Object>> slugRows(UUID mode) {
        return tables.rows("gamemode.game_mode_slug", "owner_id", mode);
    }

    private Map<String, Object> send(MockHttpServletRequestBuilder request, @Nullable Object body,
            RequestPostProcessor actor, int expected) throws Exception {
        request.with(actor);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        String response = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return response.isEmpty() ? Map.of() : json.readValue(response, Map.class);
    }

    private static RequestPostProcessor editor() {
        return staff("catalog:read", "gamemode:write", "media:write");
    }

    private static RequestPostProcessor publisher() {
        return staff("catalog:read", "gamemode:write", "gamemode:publish");
    }

    private static RequestPostProcessor staff(String... capabilities) {
        return jwt().jwt(token -> token.subject("staff").issuer("https://identity.example"))
                .authorities(Arrays.stream(capabilities).map(SimpleGrantedAuthority::new)
                        .toArray(GrantedAuthority[]::new));
    }
}
