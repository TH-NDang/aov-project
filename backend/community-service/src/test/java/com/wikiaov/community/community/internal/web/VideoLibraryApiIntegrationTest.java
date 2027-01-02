package com.wikiaov.community.community.internal.web;

import static com.wikiaov.community.testsupport.ApiCalls.ADMIN;
import static com.wikiaov.community.testsupport.ApiCalls.ROOT;
import static com.wikiaov.community.testsupport.ApiCalls.as;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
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
import com.wikiaov.community.community.internal.library.application.LibrarySync;
import com.wikiaov.community.community.internal.library.application.MatchLinking;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.ResolvedContext;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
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
    @Autowired
    JdbcTemplate jdbc;
    @Autowired
    LibrarySync sync;
    @Autowired
    MatchLinking linking;
    @MockitoBean
    JwtDecoder decoder;
    @MockitoBean
    YouTubeSource youtube;
    @MockitoBean
    HeroNames heroNames;
    @MockitoBean
    WikiCatalog catalog;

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
        var context = new ResolvedContext("VN", "vi-VN", UUID.randomUUID(), null, null, null, null, null, true, false);
        when(catalog.read(anyString(), anyString(), nullable(UUID.class), nullable(UUID.class), anyBoolean()))
                .thenReturn(new Catalog(
                        List.of(new Reference(NAKROTH, "nakroth", "Nakroth", null, null, null, null, null),
                                new Reference(MURAD, "murad", "Murad", null, null, null, null, null)),
                        List.of(), List.of(),
                        List.of(), List.of(), context));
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
    void aPlayersViewShowsTheHeroOfEveryGameItsDescriptionLists() throws Exception {
        var view = video("MURAD CÂN TẤT! | GÓC NHÌN TUYỂN THỦ #1 - AIC 2026", 300, false, """
                0:00 Highlight Intro
                0:15 Game 1: Nakroth
                1:29 Game 2: Murad
                2:47 Game 3: Một tướng mới
                """);
        lists(List.of(view), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        var found = shown("heroId", NAKROTH.toString());

        assertThat(ids(found)).containsExactly(view);
        var video = found.path("items").get(0);
        // The hero of the title leads; the others follow in the order they are played.
        assertThat(video.path("heroIds")).extracting(JsonNode::asString)
                .containsExactly(MURAD.toString(), NAKROTH.toString());
        var games = video.path("games");
        assertThat(games).extracting(game -> game.path("seconds").asInt()).containsExactly(15, 89, 167);
        assertThat(games.get(1).path("number").asInt()).isEqualTo(2);
        assertThat(games.get(1).path("heroId").asString()).isEqualTo(MURAD.toString());
        assertThat(games.get(2).path("heroId").isNull()).isTrue();
        assertThat(games.get(2).path("pick").asString()).isEqualTo("Một tướng mới");
    }

    @Test
    void theGamesTheChannelAddsLaterAreReadWithTheViews() throws Exception {
        var view = video("GÓC NHÌN TUYỂN THỦ #9 - AIC 2026", 300, false, "Cùng xem Nakroth nhé!");
        lists(List.of(view), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        jdbc.update("UPDATE community.library_video SET published_at = now(), "
                + "facts_checked_at = now() - interval '2 days' WHERE youtube_id = ?", view);
        facts.put(view, new VideoFacts(view, "GÓC NHÌN TUYỂN THỦ #9 - AIC 2026", AT, 300, 2_000L, null, channel,
                "Garena Test", false, "0:15 Game 1: Murad\n1:29 Game 2: Nakroth", null));

        sync.runAll();

        var video = api.send(get(ROOT + "/videos/" + view), null, 200);
        assertThat(video.path("heroIds")).extracting(JsonNode::asString)
                .containsExactly(MURAD.toString(), NAKROTH.toString());
        assertThat(video.path("games")).extracting(game -> game.path("seconds").asInt()).containsExactly(15, 89);
    }

    @Test
    void aPlayersViewWithoutAListOfGamesShowsTheHeroesItsDescriptionNames() throws Exception {
        var view = video("MURAD CÂN TẤT! | GÓC NHÌN TUYỂN THỦ #6 - ĐTDV 2023", 300, false,
                "Cùng xem Bâng xử lý các vị tướng Murad, Nakroth nhé!\n#ĐTDV");
        var other = video("Top 5 pha xử lý Murad", 300, false, "Có cả Nakroth");
        lists(List.of(view, other), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        assertThat(adminRow(view).path("heroIds")).extracting(JsonNode::asString)
                .containsExactly(MURAD.toString(), NAKROTH.toString());
        assertThat(adminRow(other).path("heroIds")).extracting(JsonNode::asString).containsExactly(MURAD.toString());

        // Reading the titles again keeps the heroes the description told.
        api.send(as(post(ADMIN + "/videos/retag"), EDITOR, PUBLISHER), null, 200);
        assertThat(adminRow(view).path("heroIds").size()).isEqualTo(2);
    }

    @Test
    void theGameOfANewHeroIsReadOnceTheWikiHasTheHero() throws Exception {
        var view = video("GÓC NHÌN TUYỂN THỦ #2 - AIC 2026", 300, false, "0:15 Game 1: Nakroth\n1:29 Game 2: Oswin");
        lists(List.of(view), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        var oswin = UUID.randomUUID();
        when(heroNames.heroes()).thenReturn(Optional.of(List.of(new HeroName(NAKROTH, List.of("Nakroth")),
                new HeroName(oswin, List.of("Oswin")))));

        api.send(as(post(ADMIN + "/videos/retag"), EDITOR, PUBLISHER), null, 200);

        assertThat(adminRow(view).path("heroIds")).extracting(JsonNode::asString)
                .containsExactly(NAKROTH.toString(), oswin.toString());
        var games = api.send(get(ROOT + "/videos/" + view), null, 200).path("games");
        assertThat(games.get(1).path("heroId").asString()).isEqualTo(oswin.toString());
    }

    @Test
    void aVideoSaidToBeAboutNoHeroStopsWaitingForOne() throws Exception {
        var office = video("Một ngày ở văn phòng", 120, false);
        lists(List.of(office), List.of());
        var id = addChannel();
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        var row = adminRow(office);
        assertThat(untagged(office)).isEqualTo(1);

        var none = api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", row.path("version").asLong(), "heroIds", List.of(), "automatic", false), 200);
        assertThat(untagged(office)).isZero();

        api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", none.path("version").asLong(), "automatic", true), 200);
        assertThat(untagged(office)).isEqualTo(1);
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
    void aChannelReadForItsPlayersViewsKeepsNothingElse() throws Exception {
        var view = video("【選手視角】滑到連 ID 都變 IRON BODY🔥《Garena 傳說對決》", 106, false);
        var tagged = video("สับไวไฟติดนิ้ว!😱", 74, false, "#RoV #RoVPOV");
        var other = video("【AIC 2026】精華", 600, false, "#AIC2026");
        lists(List.of(view, tagged, other), List.of());
        var id = addChannel();
        jdbc.update("UPDATE community.video_channel SET scope = 'PLAYER_VIEW', locale = 'zh-TW' WHERE channel_id = ?",
                channel);

        var report = api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);

        assertThat(report.path("added").asInt()).isEqualTo(2);
        assertThat(channelRow(id).path("scope").asString()).isEqualTo("PLAYER_VIEW");
        var shown = shown("category", "PLAYER_VIEW");
        assertThat(ids(shown)).containsExactlyInAnyOrder(view, tagged);
        var first = shown.path("items").get(0);
        assertThat(first.path("playerView").asBoolean()).isTrue();
        assertThat(first.path("playerMatch").isNull()).isTrue();
        assertThat(first.path("channel").path("locale").asString()).isEqualTo("zh-TW");

        // What was passed over is not asked about again with every look at the feed.
        when(youtube.feed(channel)).thenReturn(Optional.of(new Feed("Garena Test", uploads(List.of(other, view)))));
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
        verify(youtube, times(1)).videos(argThat(asked -> asked.contains(other)));
    }

    @Test
    void videosOfSeveralChannelsAboutOnePlayerInOneMatchAreOneCardInTheReadersLanguage() throws Exception {
        var cup = CompetitionFixture.published(api);
        var player = playerNamed(cup.player("BLUE", 1));
        var match = playedWithNakroth(cup, AT.minus(Duration.ofDays(2)));
        var vietnamese = video(player + " LÙA CẢ TEAM | GÓC NHÌN TUYỂN THỦ #1 - CUP", 300, false,
                "0:15 Game 1: Nakroth\n1:29 Game 2: Murad");
        lists(List.of(vietnamese), List.of());
        var firstId = addChannel();
        readNow(firstId);
        var first = channel;

        anotherChannel("zh-TW");
        var taiwanese = video("【選手視角】" + player + " 納克羅斯 Nakroth 🔥", 90, false);
        lists(List.of(taiwanese), List.of());
        var second = addChannel();
        jdbc.update("UPDATE community.video_channel SET locale = 'zh-TW' WHERE channel_id = ?", channel);
        readNow(second);

        var reader = api.send(get(ROOT + "/videos").param("seriesId", match), null, 200);
        assertThat(ids(reader)).containsExactly(vietnamese);
        var card = reader.path("items").get(0);
        assertThat(card.path("playerMatch").path("playerId").asString()).isEqualTo(cup.player("BLUE", 1));
        var played = card.path("playerMatch").path("match");
        assertThat(played.path("seriesId").asString()).isEqualTo(match);
        assertThat(played.path("competitionId").asString()).isEqualTo(cup.id());
        assertThat(played.path("competitionName").asString()).isEqualTo("Cup");
        assertThat(played.path("playedAt").asString()).isEqualTo("2026-11-18T12:00:00Z");
        assertThat(played.path("teams")).extracting(team -> team.path("name").asString())
                .containsExactly("BLUE team", "RED team");
        assertThat(played.path("games")).extracting(JsonNode::asInt).containsExactly(1, 2);
        assertThat(card.path("versions")).extracting(version -> version.path("id").asString())
                .containsExactly(taiwanese);
        assertThat(card.path("versions").get(0).path("channel").path("locale").asString()).isEqualTo("zh-TW");

        assertThat(ids(api.send(get(ROOT + "/videos").param("playerId", cup.player("BLUE", 1)).param("locale",
                "zh-TW"), null, 200))).containsExactly(taiwanese);
        // With a hero only the other channel's video shows, and a channel's own list hides none.
        assertThat(ids(api.send(get(ROOT + "/videos").param("seriesId", match).param("heroId", MURAD.toString())
                .param("locale", "zh-TW"), null, 200))).containsExactly(vietnamese);
        assertThat(ids(shown("playerId", cup.player("BLUE", 1)))).containsExactly(taiwanese);
        channel = first;
        assertThat(ids(shown("playerId", cup.player("BLUE", 1)))).containsExactly(vietnamese);
        assertThat(ids(shown("playerId", cup.player("BLUE", 0)))).isEmpty();

        // Only the videos that follow a player.
        lists(List.of(vietnamese, video("Highlight trong ngày", 300, false)), List.of());
        readNow(firstId);
        assertThat(ids(shown("category", "PLAYER_VIEW"))).containsExactly(vietnamese);
    }

    @Test
    void aMatchRecordedAfterItsVideoIsLinkedLaterAndAnEditorCanTakeTheLinkAway() throws Exception {
        var cup = CompetitionFixture.published(api);
        var player = playerNamed(cup.player("BLUE", 1));
        var view = video(player + " LÙA CẢ TEAM | GÓC NHÌN TUYỂN THỦ #1 - CUP", 300, false,
                "0:15 Game 1: Nakroth\n1:29 Game 2: Murad");
        lists(List.of(view), List.of());
        readNow(addChannel());
        assertThat(adminRow(view).path("playerView").asBoolean()).isTrue();
        assertThat(adminRow(view).path("playerMatch").isNull()).isTrue();

        var match = playedWithNakroth(cup, AT.minus(Duration.ofDays(2)));
        linking.all();
        var row = adminRow(view);
        assertThat(row.path("playerMatch").path("match").path("seriesId").asString()).isEqualTo(match);

        var unlinked = api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", row.path("version").asLong(), "automatic", false, "unlinked", true), 200);
        linking.all();
        assertThat(unlinked.path("matchByEditor").asBoolean()).isTrue();
        assertThat(adminRow(view).path("playerMatch").isNull()).isTrue();

        var automatic = api.send(as(put(ADMIN + "/videos/" + row.path("id").asString()), EDITOR, WRITER), Map.of(
                "expectedVersion", unlinked.path("version").asLong(), "automatic", true), 200);
        assertThat(automatic.path("matchByEditor").asBoolean()).isFalse();
        assertThat(automatic.path("playerMatch").path("match").path("seriesId").asString()).isEqualTo(match);

        // A match taken back leaves no link behind.
        cup.withdraw();
        linking.all();
        assertThat(adminRow(view).path("playerMatch").isNull()).isTrue();
    }

    @Test
    void readersCannotAskForUnknownFiltersOrEditorsLists() throws Exception {
        api.send(get(ROOT + "/videos").param("status", "HIDDEN"), null, 400);
        api.send(get(ROOT + "/videos").param("size", "100"), null, 400);
        api.send(get(ROOT + "/videos/not-an-id"), null, 404);
        api.send(get(ADMIN + "/videos"), null, 401);
        api.send(as(get(ADMIN + "/video-channels"), "reader"), null, 403);
    }

    /** A recorded match in which the blue jungler plays Nakroth, then Murad. */
    private String playedWithNakroth(CompetitionFixture cup, Instant at) throws Exception {
        var match = cup.series(at);
        cup.game(match, 1).pick("BLUE", 1, Map.of("id", NAKROTH.toString(), "name", "Nakroth")).wonBy("BLUE")
                .publish();
        cup.game(match, 2).pick("BLUE", 1, Map.of("id", MURAD.toString(), "name", "Murad")).wonBy("RED").publish();
        return match;
    }

    /** Gives a player of the fixture a nickname that a title can carry. */
    private String playerNamed(String playerId) throws Exception {
        var player = api.send(as(get(ADMIN + "/players/" + playerId), EDITOR, PUBLISHER), null, 200);
        var content = new HashMap<String, Object>(json.convertValue(player.path("content"), Map.class));
        var nickname = "Naka" + random(6);
        content.put("nickname", nickname);
        api.send(as(put(ADMIN + "/players/" + playerId), EDITOR, PUBLISHER), Map.of("version",
                player.path("version").asLong(), "content", content), 200);
        return nickname;
    }

    private void anotherChannel(String locale) {
        channel = "UC" + random(22);
        when(youtube.channel(any())).thenReturn(Optional.of(new ChannelFacts(channel, "Garena " + locale, null, null,
                null, null, 1_000L, 10L)));
    }

    private void readNow(String id) throws Exception {
        api.send(as(post(ADMIN + "/video-channels/" + id + "/sync"), EDITOR, PUBLISHER), null, 200);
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
        return video(title, seconds, streamed, null);
    }

    private String video(String title, int seconds, boolean streamed, @Nullable String description) {
        var id = random(11);
        facts.put(id, new VideoFacts(id, title, AT, seconds, 1_000L, null, channel, "Garena Test", streamed,
                description, null));
        return id;
    }

    private JsonNode shown(String filter, String value) throws Exception {
        return api.send(get(ROOT + "/videos").param("channel", channel).param(filter, value), null, 200);
    }

    private JsonNode adminRow(String youtubeId) throws Exception {
        return api.send(as(get(ADMIN + "/videos").param("q", youtubeId), EDITOR, WRITER), null, 200).path("items")
                .get(0);
    }

    private int untagged(String youtubeId) throws Exception {
        return api.send(as(get(ADMIN + "/videos").param("q", youtubeId).param("untagged", "true"), EDITOR, WRITER),
                null, 200).path("totalElements").asInt();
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
