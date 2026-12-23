package com.wikiaov.terminology.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.anonymous;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.media.MediaUsageProvider;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.annotation.DirtiesContext.ClassMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/** The clips of glossary terms (ADR-070), on terms the migrations seed. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = ClassMode.AFTER_CLASS)
@DockerBacked
@SuppressWarnings("unchecked")
class TermClipsIntegrationTest {
    private static final String PUBLIC = "/api/wiki/v1/term-clips";
    private static final String TERMS = "/api/wiki/v1/admin/reference-terms/";

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcClient jdbc;
    @Autowired
    List<MediaUsageProvider> usages;

    @Test
    void anEditorGivesATermAClipReadersSeeAtOnceThenChangesAndRemovesIt() throws Exception {
        UUID video = asset("TERM_CLIP", "video/mp4");
        UUID still = asset("TERM_CLIP", "image/webp");
        String path = TERMS + "noi-tai/clip";

        var saved = send(put(path), body(null, video, still), editor(), 200);

        assertThat(saved).containsEntry("referenceKey", "noi-tai").containsEntry("speed", 0.5);
        assertThat(clip("noi-tai")).isEqualTo(saved);
        assertThat(((Map<String, Object>) saved.get("video")).get("semanticType")).isEqualTo("TERM_CLIP");
        assertThat(usages.stream().flatMap(provider -> provider.findUsages(video).stream()).toList())
                .singleElement().satisfies(usage -> {
                    assertThat(usage.propertyRole()).isEqualTo("CLIP:noi-tai");
                    assertThat(usage.ownerName()).isEqualTo("Nội tại");
                });
        assertThat(usages.stream().flatMap(provider -> provider.findAllUsages()
                .getOrDefault(still, List.of()).stream()).toList())
                .singleElement().satisfies(usage -> assertThat(usage.propertyRole()).isEqualTo("CLIP_STILL:noi-tai"));

        send(put(path), body(null, video, still), editor(), 409);
        var changed = send(put(path), body(saved.get("version"), video, asset("TERM_CLIP", "image/png")), editor(),
                200);
        assertThat(changed.get("version")).isNotEqualTo(saved.get("version"));
        send(delete(path).param("expectedVersion", saved.get("version").toString()), null, editor(), 409);
        send(delete(path).param("expectedVersion", changed.get("version").toString()), null, editor(), 204);
        assertThat(clip("noi-tai")).isNull();
        send(delete(path).param("expectedVersion", "0"), null, editor(), 404);
    }

    @Test
    void aClipNeedsATermItsTwoFilesAndTheSamePicturesInEveryLanguage() throws Exception {
        UUID video = asset("TERM_CLIP", "video/mp4");
        UUID still = asset("TERM_CLIP", "image/webp");
        String path = TERMS + "giap/clip";

        assertThat(send(put(TERMS + "khong-co/clip"), body(null, video, still), editor(), 404))
                .containsEntry("code", "REFERENCE_TERM_NOT_FOUND");
        for (var wrong : List.of(body(null, still, still), body(null, video, video),
                body(null, video, asset("OTHER", "image/webp")), body(null, UUID.randomUUID(), still),
                with(body(null, video, still), "captions", List.of(caption("vi-VN", 2), caption("vi-VN", 2))),
                with(body(null, video, still), "captions", List.of(caption("vi-VN", 2), caption("en-US", 1))))) {
            assertThat(send(put(path), wrong, editor(), 422)).containsEntry("code", "REFERENCE_CLIP_INVALID");
        }
        send(put(path), with(body(null, video, still), "speed", 0), editor(), 400);
        send(put(path), body(null, video, still), reader(), 403);
        assertThat(clip("giap")).isNull();
    }

    @Test
    void theGlossaryLeavesOutTermsItDoesNotListAndAnswersWithAnEntityTag() throws Exception {
        UUID video = asset("TERM_CLIP", "video/mp4");
        UUID still = asset("TERM_CLIP", "image/webp");
        send(put(TERMS + "caesar/clip"), body(null, video, still), editor(), 200);
        send(put(TERMS + "la-chan/clip"), body(null, video, still), editor(), 200);

        assertThat(clip("caesar")).isNull();
        assertThat(clip("la-chan")).isNotNull();
        String tag = mvc.perform(get(PUBLIC).with(anonymous())).andExpect(status().isOk())
                .andExpect(header().exists("ETag")).andReturn().getResponse().getHeader("ETag");
        mvc.perform(get(PUBLIC).with(anonymous()).header("If-None-Match", tag)).andExpect(status().isNotModified());
    }

    private static Map<String, Object> body(@Nullable Object version, UUID video, UUID still) {
        var body = new HashMap<String, Object>(Map.of("videoAssetId", video, "stillAssetId", still, "speed", 0.5,
                "captions", List.of(caption("vi-VN", 2), caption("en-US", 2))));
        if (version != null) {
            body.put("expectedVersion", version);
        }
        return body;
    }

    private static Map<String, Object> with(Map<String, Object> body, String key, Object value) {
        body.put(key, value);
        return body;
    }

    private static Map<String, Object> caption(String locale, int sides) {
        return Map.of("locale", locale, "sides",
                List.of(Map.of("title", "A", "value", "1"),
                        Map.of("title", "B", "detail", "b", "value", "2", "unit", "u")).subList(0, sides));
    }

    /** An active asset with a current version, as an upload leaves it. */
    private UUID asset(String type, String mimeType) {
        UUID asset = UUID.randomUUID();
        UUID version = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO media.media_asset (id, semantic_type, lifecycle_state, last_version_no, lock_version,
                    created_at, created_by_issuer, created_by_subject, updated_at)
                VALUES (:id, :type, 'ACTIVE', 1, 0, now(), 'test', 'test', now())
                """).param("id", asset).param("type", type).update();
        jdbc.sql("""
                INSERT INTO media.media_asset_version (id, asset_id, version_no, storage_alias, object_key, mime_type,
                    width, height, size_bytes, sha256, state, lock_version, created_at, created_by_issuer,
                    created_by_subject)
                VALUES (:id, :asset, 1, 'primary', :key, :mime, 1600, 500, 1, :sha, 'READY', 0, now(), 'test', 'test')
                """).param("id", version).param("asset", asset).param("key", "assets/" + asset + "/" + version)
                .param("mime", mimeType).param("sha", version.toString().replace("-", "").repeat(2)).update();
        jdbc.sql("UPDATE media.media_asset SET current_version_id = :version WHERE id = :id").param("version", version)
                .param("id", asset).update();
        return asset;
    }

    private @Nullable Map<String, Object> clip(String term) throws Exception {
        var items = (List<Map<String, Object>>) send(get(PUBLIC), null, anonymous(), 200).get("items");
        return items.stream().filter(item -> term.equals(item.get("referenceKey"))).findFirst().orElse(null);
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

    private static RequestPostProcessor reader() {
        return jwt().jwt(token -> token.issuer("https://issuer.test").subject("reader"))
                .authorities(new SimpleGrantedAuthority("catalog:read"));
    }

    private static RequestPostProcessor editor() {
        return jwt().jwt(token -> token.issuer("https://issuer.test").subject("editor"))
                .authorities(new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"));
    }
}
