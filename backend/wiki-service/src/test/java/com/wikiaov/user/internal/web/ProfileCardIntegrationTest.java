package com.wikiaov.user.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.TestcontainersConfiguration;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.user.internal.domain.ProfileKey;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Covers and public profile cards (ADR-042), with the media contract answered by the test. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@ActiveProfiles("test")
@DockerBacked
class ProfileCardIntegrationTest {
    private static final String BASE = "/api/wiki/v1";
    private static final String ISSUER = "https://identity.example";

    @Autowired
    MockMvc mvc;
    @Autowired
    List<MediaUsageProvider> usageProviders;
    @MockitoBean
    MediaAssets media;

    private final Map<UUID, MediaAssetReference> assets = new HashMap<>();

    @BeforeEach
    void answerMedia() {
        assets.clear();
        when(media.find(any(UUID.class)))
                .thenAnswer(invocation -> Optional.ofNullable(assets.get(invocation.<UUID>getArgument(0))));
        when(media.findAll(anyCollection())).thenAnswer(invocation -> invocation.<Collection<UUID>>getArgument(0)
                .stream().filter(assets::containsKey).collect(Collectors.toMap(id -> id, assets::get)));
    }

    @Test
    void aSkinArtBecomesTheCoverAndAClientThatOmitsTheCoverKeepsIt() throws Exception {
        String subject = UUID.randomUUID().toString();
        UUID art = asset(MediaSemanticType.HERO_SKIN_ART, MediaAssetState.ACTIVE);

        save(subject, 0, ",\"cover\":{\"assetId\":\"" + art + "\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.coverAssetId").value(art.toString()))
                .andExpect(jsonPath("$.coverUrl").value("https://img.example/assets/" + art + "/v1.webp"));
        save(subject, 1, "").andExpect(status().isOk()).andExpect(jsonPath("$.coverAssetId").value(art.toString()));
        save(subject, 2, ",\"cover\":{\"assetId\":null}").andExpect(status().isOk())
                .andExpect(jsonPath("$.coverAssetId").isEmpty()).andExpect(jsonPath("$.coverUrl").isEmpty());
    }

    @Test
    void aCoverMustBeASkinArtTheWikiCanShow() throws Exception {
        UUID head = asset(MediaSemanticType.HERO_HEAD, MediaAssetState.ACTIVE);
        UUID retired = asset(MediaSemanticType.HERO_SKIN_ART, MediaAssetState.DEPRECATED);

        for (UUID cover : List.of(head, retired, UUID.randomUUID())) {
            save(UUID.randomUUID().toString(), 0, ",\"cover\":{\"assetId\":\"" + cover + "\"}")
                    .andExpect(status().isUnprocessableContent())
                    .andExpect(jsonPath("$.code").value("USER_COVER_INVALID"));
        }
    }

    @Test
    void anyoneReadsACardByTheKeyOfTheAccountsIssuerAndSubject() throws Exception {
        String subject = UUID.randomUUID().toString();
        UUID art = asset(MediaSemanticType.HERO_SKIN_ART, MediaAssetState.ACTIVE);
        save(subject, 0, ",\"cover\":{\"assetId\":\"" + art + "\"}").andExpect(status().isOk());
        UUID key = ProfileKey.of(ISSUER, subject);

        mvc.perform(get(BASE + "/profile-cards").param("keys", key + "," + UUID.randomUUID()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].key").value(key.toString()))
                .andExpect(jsonPath("$.items[0].biography").value("Hello"))
                .andExpect(jsonPath("$.items[0].avatarUrl").isEmpty())
                .andExpect(jsonPath("$.items[0].coverUrl").value("https://img.example/assets/" + art + "/v1.webp"));
    }

    @Test
    void aCardShowsNoCoverOnceItsPictureIsRetired() throws Exception {
        String subject = UUID.randomUUID().toString();
        UUID art = asset(MediaSemanticType.HERO_SKIN_ART, MediaAssetState.ACTIVE);
        save(subject, 0, ",\"cover\":{\"assetId\":\"" + art + "\"}").andExpect(status().isOk());
        assets.put(art, reference(art, MediaSemanticType.HERO_SKIN_ART, MediaAssetState.DEPRECATED));

        mvc.perform(get(BASE + "/profile-cards").param("keys", ProfileKey.of(ISSUER, subject).toString()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].coverUrl").isEmpty());
    }

    @Test
    void askingForMoreThanSixtyCardsAtOnceIsRefused() throws Exception {
        String keys = IntStream.range(0, 61).mapToObj(ignored -> UUID.randomUUID().toString())
                .collect(Collectors.joining(","));

        mvc.perform(get(BASE + "/profile-cards").param("keys", keys)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("USER_PROFILE_CARDS_LIMIT"));
        mvc.perform(get(BASE + "/profile-cards").param("keys", "not-a-key")).andExpect(status().isBadRequest());
    }

    @Test
    void aChosenCoverIsReportedAsAUseOfThePicture() throws Exception {
        UUID art = asset(MediaSemanticType.HERO_SKIN_ART, MediaAssetState.ACTIVE);
        save(UUID.randomUUID().toString(), 0, ",\"cover\":{\"assetId\":\"" + art + "\"}").andExpect(status().isOk());

        var usages = usageProviders.stream().flatMap(provider -> provider.findUsages(art).stream()).toList();
        assertThat(usages).singleElement().satisfies(usage -> {
            assertThat(usage.ownerDomain()).isEqualTo("USER");
            assertThat(usage.propertyRole()).isEqualTo("COVER");
        });
        assertThat(usageProviders.stream().flatMap(provider -> provider.findAllUsages()
                .getOrDefault(art, List.of()).stream()).toList()).hasSize(1);
    }

    private UUID asset(MediaSemanticType type, MediaAssetState state) {
        UUID id = UUID.randomUUID();
        assets.put(id, reference(id, type, state));
        return id;
    }

    private static MediaAssetReference reference(UUID id, MediaSemanticType type, MediaAssetState state) {
        return new MediaAssetReference(id, type, state, new MediaAssetReference.CurrentVersion(UUID.randomUUID(),
                "image/webp", 1280, 720, "https://img.example/assets/" + id + "/v1.webp"));
    }

    private ResultActions save(String subject, long version, String extra)
            throws Exception {
        return mvc.perform(put(BASE + "/users/me").with(person(subject)).contentType("application/json")
                .content("""
                        {"displayName":"Test user","biography":"Hello","locale":"vi-VN","timeZone":"Asia/Ho_Chi_Minh",
                         "avatarAssetId":null,"expectedVersion":%d%s}
                        """.formatted(version, extra)));
    }

    private static RequestPostProcessor person(String subject) {
        return jwt().jwt(token -> token.subject(subject).issuer(ISSUER).claim("name", "Tester"));
    }
}
