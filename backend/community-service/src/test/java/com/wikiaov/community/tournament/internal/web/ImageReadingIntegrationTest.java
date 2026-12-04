package com.wikiaov.community.tournament.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Found;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Reading;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

/** The recorder's picture reading, with the wiki catalogue and the image reader stubbed (ADR-045). */
@CommunityApplicationTest
@TestPropertySource(properties = {"community.image-reader.url=http://image-reader.test",
        "community.image-reader.max-image-bytes=1000"})
class ImageReadingIntegrationTest {
    private static final String[] EDITOR = {"tournament:read", "tournament:write"};
    private static final UUID ITEM = UUID.randomUUID();
    private static final byte[] PICTURE = {(byte) 0x89, 'P', 'N', 'G'};

    @Autowired
    MockMvc mvc;

    @Autowired
    JsonMapper json;

    @MockitoBean
    JwtDecoder decoder;

    @MockitoBean
    WikiCatalog catalogs;

    @MockitoBean
    ImageReader reader;

    private ApiCalls api;

    @BeforeEach
    void stub() {
        api = new ApiCalls(mvc, json);
        when(catalogs.read(eq("VN"), eq("vi-VN"), any(), any(), eq(false))).thenReturn(new Catalog(List.of(),
                List.of(new Reference(ITEM, "kiem-dai", "Kiếm dài", "https://img.example/kiem.png", 1, null, null,
                        null, List.of(), false, null, null)),
                List.of(), List.of(), List.of(), null, List.of()));
        when(reader.read(eq(PICTURE), any(), eq(false))).thenReturn(new Reading(640, 360,
                List.of(new Found("item", ITEM.toString(), 10, 20, 32, 32, 0.9, true, List.of(), "icon", null, null)),
                0));
    }

    @Test
    void anEditorReadsAPictureIntoReferencesOfTheGamesCatalogue() throws Exception {
        var answer = api.send(as(post(ADMIN + "/image-readings").param("region", "VN").param("locale", "vi-VN")
                .contentType(MediaType.IMAGE_PNG).content(PICTURE), "editor", EDITOR), null, 200);

        assertThat(answer.path("width").asInt()).isEqualTo(640);
        assertThat(answer.path("found").get(0).path("kind").asString()).isEqualTo("ITEM");
        assertThat(answer.path("found").get(0).path("id").asString()).isEqualTo(ITEM.toString());
        assertThat(answer.path("found").get(0).path("box").path("width").asDouble()).isEqualTo(32);
        assertThat(answer.path("found").get(0).path("source").asString()).isEqualTo("ICON");
    }

    @Test
    void aReaderWithoutTheRightToRecordCannotReadPictures() throws Exception {
        api.send(as(post(ADMIN + "/image-readings").contentType(MediaType.IMAGE_PNG).content(PICTURE), "reader",
                "tournament:read"), null, 403);

        verify(reader, never()).read(any(), any(), eq(false));
    }

    @Test
    void aPictureOverTheLimitIsRefusedBeforeTheReaderIsAsked() throws Exception {
        var answer = api.send(as(post(ADMIN + "/image-readings").contentType(MediaType.IMAGE_PNG)
                .content(new byte[1001]), "editor", EDITOR), null, 400);

        assertThat(answer.path("code").asString()).isEqualTo("TOURNAMENT_INVALID_CONTENT");
        verify(reader, never()).read(any(), any(), eq(false));
    }

    @Test
    void theGamesTeamsAndPlayersMayBeNamed() throws Exception {
        api.send(as(post(ADMIN + "/image-readings").param("teams", UUID.randomUUID() + "," + UUID.randomUUID())
                .param("players", UUID.randomUUID().toString()).contentType(MediaType.IMAGE_PNG).content(PICTURE),
                "editor", EDITOR), null, 200);

        verify(reader).read(eq(PICTURE), any(), eq(false));
    }

    @Test
    void aQueryParameterThatIsNotKnownIsRefused() throws Exception {
        api.send(as(post(ADMIN + "/image-readings").param("crop", "1").contentType(MediaType.IMAGE_PNG)
                .content(PICTURE), "editor", EDITOR), null, 400);
    }
}
