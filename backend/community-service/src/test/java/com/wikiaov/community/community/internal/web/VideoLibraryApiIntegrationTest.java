package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.ChannelFacts;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Feed;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.UploadPage;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The video library of official channels (ADR-047), read from a stubbed YouTube and driven through HTTP. */
@CommunityApplicationTest
class VideoLibraryApiIntegrationTest {
    private static final String EDITOR = "editor";
    private static final String[] PUBLISHER = {"tournament:read", "tournament:write", "tournament:publish"};
    private static final String[] WRITER = {"tournament:read", "tournament:write"};
    private static final Instant AT = Instant.parse("2026-11-20T12:00:00Z");
    private static final UUID NAKROTH = UUID.randomUUID();
    private static final UUID MURAD = UUID.randomUUID();

    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    YouTubeSource youtube;
    @MockitoBean
    HeroNames heroNames;

    private ApiCalls api;
    private String channel;
    private final Map<String, VideoFacts> facts = new HashMap<>();

    @BeforeEach
    void stub() {
        api = new ApiCalls(mvc, json);
        channel = "UC" + random(22);
        facts.clear();
        when(youtube.dataApi()).thenReturn(true);
        when(youtube.channel(any())).thenReturn(Optional.of(new ChannelFacts(channel, "Garena Test", "@garenatest",
                null, "https://yt3.ggpht.com/a", null, 1_000L, 10L)));
        when(heroNames.heroes()).thenReturn(Optional.of(List.of(new HeroName(NAKROTH, List.of("Nakroth")),
                new HeroName(MURAD, List.of("Murad")))));
        when(youtube.videos(anyCollection())).thenAnswer(call -> {
            Collection<String> ids = call.getArgument(0);
            return ids.stream().map(facts::get).filter(Objects::nonNull).toList();
        });
    }

    @Test
    void aChannelIsReadWithItsShortsApartAndItsBroadcastsHidden() throws Exception {
        var guide = video("Hướng dẫn chơi Nakroth đi rừng", 600, false);
        var broadcast = video("Trực tiếp Đấu Trường Danh Vọng", 3 * 3600, true);
        var premiere = video("Cốt truyện: hoạt hình mới", 240, true);
        var shorts = video("Nakroth pentakill #shorts", 30, false);
        lists(List.of(guide, broadcast, premiere), List.of(shorts));
        var id = addChannel();

        var report = api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        assertThat(report.path("added").asInt()).isEqualTo(4);
        assertThat(report.path("pages").asInt()).isEqualTo(2);
        assertThat(report.path("error").isNull()).isTrue();

        var shown = shown("form", "SHORT");
        assertThat(ids(shown)).containsExactly(shorts);
        var first = shown.path("items").get(0);
        assertThat(first.path("form").asString()).isEqualTo("SHORT");
        assertThat(first.path("category").asString()).isEqualTo("HIGHLIGHT");
        assertThat(first.path("heroIds").get(0).asString()).isEqualTo(NAKROTH.toString());
        assertThat(first.path("channel").path("id").asString()).isEqualTo(channel);
        assertThat(first.path("channel").path("title").asString()).isEqualTo("Garena Test");

        assertThat(ids(shown("form", "VIDEO"))).containsExactlyInAnyOrder(guide, premiere);
        assertThat(ids(shown("heroId", NAKROTH.toString()))).containsExactlyInAnyOrder(guide, shorts);
        // A form's page also reads the videos of the hero holding it; without a hero the holder means nothing.
        var withHolder = api.send(get(ROOT + "/videos").param("channel", channel).param("heroId", MURAD.toString())
                .param("holderId", NAKROTH.toString()), null, 200);
        assertThat(ids(withHolder)).containsExactlyInAnyOrder(guide, shorts);
        assertThat(ids(shown("holderId", NAKROTH.toString()))).containsExactlyInAnyOrder(guide, premiere, shorts);
        assertThat(ids(shown("category", "LORE"))).containsExactly(premiere);
        api.send(get(ROOT + "/videos/" + broadcast), null, 404);

        var recordings = api.send(as(get(ADMIN + "/videos").param("form", "LIVE").param("channel", channel), EDITOR,
                WRITER), null, 200);
        assertThat(ids(recordings, "youtubeId")).containsExactly(broadcast);
        assertThat(recordings.path("items").get(0).path("status").asString()).isEqualTo("HIDDEN");

        var listed = channelRow(id);
        assertThat(listed.path("videosDone").asBoolean()).isTrue();
        assertThat(listed.path("shortsDone").asBoolean()).isTrue();
        assertThat(listed.path("counts").path("videos").asLong()).isEqualTo(2);
        assertThat(listed.path("counts").path("shorts").asLong()).isEqualTo(1);
        assertThat(listed.path("counts").path("lives").asLong()).isEqualTo(1);
    }

    @Test
    void onceTheBackCatalogueIsInNewUploadsComeFromTheFeed() throws Exception {
        var old = video("Murad combo cơ bản", 300, false);
        lists(List.of(old), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        var fresh = video("Murad vs Nakroth #shorts", 25, false);
        when(youtube.feed(channel)).thenReturn(Optional.of(new Feed("Garena Test", List.of(
                new Upload(fresh, "Murad vs Nakroth", AT.plusSeconds(60), 10L, true),
                new Upload(old, "Murad combo cơ bản", AT, 10L, false)))));

        var report = api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        assertThat(report.path("added").asInt()).isEqualTo(1);
        assertThat(report.path("pages").asInt()).isZero();
        var shown = shown("form", "SHORT");
        assertThat(ids(shown)).containsExactly(fresh);
        assertThat(shown.path("items").get(0).path("heroIds")).hasSize(2);
    }

    @Test
    void anEditorsCategoryAndHeroesStayWhenTitlesAreReadAgain() throws Exception {
        var guide = video("Hướng dẫn Nakroth", 600, false);
        var other = video("Một ngày ở văn phòng", 120, false);
        lists(List.of(guide, other), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        var row = adminRow(guide);

        var edited = api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", row.path("version").asLong(), "category", "HIGHLIGHT", "heroIds", List.of(MURAD),
                "automatic", false), 200);
        assertThat(edited.path("categoryByEditor").asBoolean()).isTrue();
        assertThat(edited.path("heroesByEditor").asBoolean()).isTrue();
        api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", row.path("version").asLong(), "category", "GUIDE", "automatic", false), 409);

        api.send(as(post(ADMIN + "/videos/retag"), EDITOR, PUBLISHER), null, 200);

        var kept = adminRow(guide);
        assertThat(kept.path("category").asString()).isEqualTo("HIGHLIGHT");
        assertThat(kept.path("heroIds").get(0).asString()).isEqualTo(MURAD.toString());
        assertThat(adminRow(other).path("category").asString()).isEqualTo("OTHER");

        var automatic = api.send(as(put(ADMIN + "/videos/" + kept.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", kept.path("version").asLong(), "automatic", true), 200);
        assertThat(automatic.path("category").asString()).isEqualTo("GUIDE");
        assertThat(automatic.path("heroIds").get(0).asString()).isEqualTo(NAKROTH.toString());
    }

    @Test
    void hidingAVideoNeedsAPublisherAndTakesItOffTheWiki() throws Exception {
        var first = video("Highlight Nakroth", 200, false);
        var second = video("Highlight Murad", 200, false);
        var broadcast = video("Chung kết trực tiếp", 4 * 3600, true);
        lists(List.of(first, second, broadcast), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        var row = adminRow(first);

        api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", row.path("version").asLong(), "status", "HIDDEN", "automatic", false), 403);
        api.send(as(post(ADMIN + "/videos/bulk"), EDITOR, WRITER), Map.of("ids", List.of(row.path("id").asString()),
                "status", "HIDDEN"), 403);
        var bulk = api.send(as(post(ADMIN + "/videos/bulk"), EDITOR, PUBLISHER), Map.of("ids",
                List.of(row.path("id").asString(), adminRow(second).path("id").asString()), "status", "HIDDEN"), 200);

        assertThat(bulk.path("changed").asInt()).isEqualTo(2);
        assertThat(ids(shown("form", "VIDEO"))).isEmpty();
        api.send(get(ROOT + "/videos/" + first), null, 404);

        var recording = api.send(as(get(ADMIN + "/videos").param("form", "LIVE").param("channel", channel), EDITOR,
                WRITER), null, 200).path("items").get(0);
        api.send(as(put(ADMIN + "/videos/" + recording.path("id").asString()), EDITOR, PUBLISHER), Map.of(
                "expectedVersion", recording.path("version").asLong(), "status", "PUBLISHED", "automatic", false),
                200);
        var published = api.send(get(ROOT + "/videos/" + broadcast), null, 200);
        assertThat(published.path("form").asString()).isEqualTo("VIDEO");
        assertThat(ids(shown("form", "VIDEO"))).containsExactly(broadcast);
    }

    @Test
    void aChannelOffIsNotReadByTheRunAndKeepsItsVideos() throws Exception {
        lists(List.of(video("Hướng dẫn Murad", 300, false)), List.of());
        var id = addChannel();
        var row = channelRow(id);

        var off = api.send(as(put(ADMIN + "/video-channels/" + id), EDITOR, PUBLISHER), Map.of("enabled", false,
                "autoPublish", false), 200);

        assertThat(off.path("enabled").asBoolean()).isFalse();
        assertThat(off.path("autoPublish").asBoolean()).isFalse();
        assertThat(row.path("checkedAt").isNull()).isTrue();
        api.send(as(put(ADMIN + "/video-channels/" + id), EDITOR, WRITER), Map.of("enabled", true,
                "autoPublish", true), 403);

        var report = api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        assertThat(report.path("added").asInt()).isEqualTo(1);
        var draft = adminRow(api.send(as(get(ADMIN + "/videos").param("channel", channel), EDITOR, WRITER), null,
                200).path("items").get(0).path("youtubeId").asString());
        assertThat(draft.path("status").asString()).isEqualTo("DRAFT");
        assertThat(ids(shown("form", "VIDEO"))).isEmpty();
    }

    @Test
    void theStartOfTheLibraryListsShortsAndCategories() throws Exception {
        var guide = video("Hướng dẫn Nakroth", 600, false);
        var shorts = video("Murad #shorts", 20, false);
        lists(List.of(guide), List.of(shorts));
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        var overview = api.send(get(ROOT + "/videos/overview"), null, 200);

        var shortIds = new ArrayList<String>();
        overview.path("shorts").forEach(item -> shortIds.add(item.path("id").asString()));
        assertThat(shortIds).contains(shorts);
        assertThat(overview.path("shortCount").asLong()).isPositive();
        var guides = new ArrayList<String>();
        overview.path("categories").forEach(row -> {
            if ("GUIDE".equals(row.path("category").asString())) {
                row.path("videos").forEach(item -> guides.add(item.path("id").asString()));
            }
        });
        assertThat(guides).contains(guide);
    }

    @Test
    void aCreatorsTipsOnHeroesWaitForAnEditorAndStayOutOfTheOfficialRows() throws Exception {
        var tip = video("5 Mẹo Giúp Bạn Múa Nakroth Giỏi Hơn", 640, false);
        var tipShort = video("Combo Murad chuẩn #shorts", 40, false);
        var match = video("Bá Khí Vs Milkyway | Siêu Sao Đại Chiến", 900, false);
        var wholeGame = video("Cách chơi Nakroth cả trận rank Thách Đấu", 40 * 60, false);
        var noHero = video("8 Mẹo Đi Mid Cơ Bản Và Nâng Cao", 600, false);
        lists(List.of(tip, match, wholeGame, noHero), List.of(tipShort));
        var id = api.send(as(post(ADMIN + "/video-channels"), EDITOR, PUBLISHER), Map.of("url",
                "https://www.youtube.com/channel/" + channel, "kind", "CREATOR"), 200);
        assertThat(id.path("kind").asString()).isEqualTo("CREATOR");
        assertThat(id.path("autoPublish").asBoolean()).isFalse();

        api.send(as(post(ADMIN + "/video-channels/" + id.path("id").asString() + "/sync"), EDITOR, PUBLISHER), null,
                200);

        var drafts = api.send(as(get(ADMIN + "/videos").param("kind", "CREATOR").param("status", "DRAFT"), EDITOR,
                WRITER), null, 200);
        assertThat(ids(drafts, "youtubeId")).containsExactlyInAnyOrder(tip, tipShort);
        assertThat(adminRow(tip).path("category").asString()).isEqualTo("GUIDE");
        assertThat(adminRow(match).path("status").asString()).isEqualTo("HIDDEN");
        assertThat(adminRow(wholeGame).path("status").asString()).isEqualTo("HIDDEN");
        assertThat(adminRow(noHero).path("status").asString()).isEqualTo("HIDDEN");

        api.send(as(post(ADMIN + "/videos/bulk"), EDITOR, PUBLISHER), Map.of("ids",
                List.of(adminRow(tip).path("id").asString(), adminRow(tipShort).path("id").asString()), "status",
                "PUBLISHED"), 200);

        var tips = api.send(get(ROOT + "/videos").param("kind", "CREATOR").param("heroId", NAKROTH.toString()), null,
                200);
        assertThat(ids(tips)).containsExactly(tip);
        assertThat(tips.path("items").get(0).path("channel").path("kind").asString()).isEqualTo("CREATOR");
        assertThat(ids(api.send(get(ROOT + "/videos").param("heroId", NAKROTH.toString()), null, 200)))
                .doesNotContain(tip);
        assertThat(ids(shown("form", "SHORT"))).containsExactly(tipShort);
        var overview = api.send(get(ROOT + "/videos/overview"), null, 200);
        overview.path("channels").forEach(row -> assertThat(row.path("id").asString()).isNotEqualTo(channel));
        overview.path("shorts").forEach(row -> assertThat(row.path("id").asString()).isNotEqualTo(tipShort));
        api.send(get(ROOT + "/videos/" + tip), null, 200);
    }

    @Test
    void readersCannotAskForUnknownFiltersOrEditorsLists() throws Exception {
        api.send(get(ROOT + "/videos").param("status", "HIDDEN"), null, 400);
        api.send(get(ROOT + "/videos").param("size", "100"), null, 400);
        api.send(get(ROOT + "/videos").param("kind", "FAN"), null, 400);
        api.send(get(ROOT + "/videos/not-an-id"), null, 404);
        api.send(get(ADMIN + "/videos"), null, 401);
        api.send(as(get(ADMIN + "/video-channels"), "reader"), null, 403);
    }

    private String addChannel() throws Exception {
        return api.send(as(post(ADMIN + "/video-channels"), EDITOR, PUBLISHER), Map.of("url",
                "https://www.youtube.com/channel/" + channel), 200).path("id").asString();
    }

    /** One page of each list of the channel, and nothing in its feed. */
    private void lists(List<String> videos, List<String> shorts) {
        when(youtube.playlist(eq("UULF" + channel.substring(2)), isNull(), anyInt()))
                .thenReturn(Optional.of(new UploadPage(uploads(videos), null)));
        when(youtube.playlist(eq("UUSH" + channel.substring(2)), isNull(), anyInt()))
                .thenReturn(Optional.of(new UploadPage(uploads(shorts), null)));
        when(youtube.feed(channel)).thenReturn(Optional.of(new Feed("Garena Test", List.of())));
    }

    private List<Upload> uploads(List<String> ids) {
        return ids.stream().map(id -> new Upload(id, facts.get(id).title(), AT, null, false)).toList();
    }

    private String video(String title, int seconds, boolean streamed) {
        var id = random(11);
        facts.put(id, new VideoFacts(id, title, AT, seconds, 1_000L, null, channel, "Garena Test", streamed));
        return id;
    }

    private JsonNode shown(String filter, String value) throws Exception {
        return api.send(get(ROOT + "/videos").param("channel", channel).param(filter, value), null, 200);
    }

    private JsonNode adminRow(String youtubeId) throws Exception {
        return api.send(as(get(ADMIN + "/videos").param("q", youtubeId), EDITOR, WRITER), null, 200).path("items")
                .get(0);
    }

    private JsonNode channelRow(String id) throws Exception {
        for (var row : api.send(as(get(ADMIN + "/video-channels"), EDITOR, WRITER), null, 200)) {
            if (row.path("id").asString().equals(id)) {
                return row;
            }
        }
        throw new AssertionError("No channel " + id);
    }

    private static List<String> ids(JsonNode slice) {
        return ids(slice, "id");
    }

    private static List<String> ids(JsonNode slice, String field) {
        var ids = new ArrayList<String>();
        slice.path("items").forEach(item -> ids.add(item.path(field).asString()));
        return ids;
    }

    private static String random(int length) {
        return (UUID.randomUUID().toString() + UUID.randomUUID()).replace("-", "").substring(0, length);
    }
}
