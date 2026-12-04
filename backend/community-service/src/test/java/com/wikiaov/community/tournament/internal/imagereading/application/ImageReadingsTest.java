package com.wikiaov.community.tournament.internal.imagereading.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.HeroPortrait;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.SkinHead;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Player;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Kind;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Source;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Alternative;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Found;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Reading;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Thing;
import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRecord;
import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRecord;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class ImageReadingsTest {
    private static final UUID HERO = UUID.randomUUID(), FORM = UUID.randomUUID(), ITEM = UUID.randomUUID(),
            EMBLEM = UUID.randomUUID(), SPELL = UUID.randomUUID(), ARCANA = UUID.randomUUID();
    private static final byte[] PICTURE = {1, 2, 3};

    private final WikiCatalog catalogs = mock(WikiCatalog.class);
    private final ImageReader reader = mock(ImageReader.class);
    private final TeamRepository teams = mock(TeamRepository.class);
    private final PlayerRepository players = mock(PlayerRepository.class);
    @SuppressWarnings("unchecked")
    private final ArgumentCaptor<List<Thing>> things = ArgumentCaptor.forClass(List.class);
    private final ImageReadings readings = new ImageReadings(
            new ImageReaderSettings("http://image-reader:8096", Duration.ofSeconds(5), 100), catalogs, reader, teams,
            players);

    @Test
    void aHeroIsLookedForByItsHeadAndConfirmedByItsSkinsFoundByIdOrCode() {
        var things = ImageReadings.things(catalog(), List.of(new SkinHead(HERO, "valhein", "https://img/skin-1.png"),
                new SkinHead(null, "valhein", "https://img/skin-2.png"),
                new SkinHead(UUID.randomUUID(), "someone-else", "https://img/other.png")), List.of());

        assertThat(things).filteredOn(thing -> thing.kind().equals("hero")).singleElement().satisfies(thing -> {
            assertThat(thing.id()).isEqualTo(HERO.toString());
            assertThat(thing.icons()).containsExactly("https://img/valhein.png", "https://img/skin-1.png",
                    "https://img/skin-2.png");
        });
    }

    @Test
    void aHeroIsAlsoLookedForByItsPortraitAsABanShowsIt() {
        var things = ImageReadings.things(catalog(), List.of(new SkinHead(HERO, "valhein", "https://img/skin-1.png")),
                List.of(new HeroPortrait(HERO, "https://img/valhein-portrait.png"),
                        new HeroPortrait(FORM, "https://img/form-portrait.png")));

        assertThat(things).filteredOn(thing -> thing.kind().equals("hero"))
                .extracting(Thing::id, Thing::icons, Thing::portrait)
                .containsExactly(
                        tuple(HERO.toString(), List.of("https://img/valhein.png", "https://img/skin-1.png"),
                                "https://img/valhein-portrait.png"),
                        // A form without a head is still found banned.
                        tuple(FORM.toString(), List.of(), "https://img/form-portrait.png"));
        assertThat(things).filteredOn(thing -> !thing.kind().equals("hero")).extracting(Thing::portrait)
                .containsOnlyNulls();
    }

    @Test
    void itemsEmblemsAndSpellsAreLookedForByTheirIconsAndArcanaByName() {
        var things = ImageReadings.things(catalog(), List.of(), List.of());

        assertThat(things).extracting(Thing::kind, Thing::id, Thing::icons).contains(
                tuple("item", ITEM.toString(), List.of("https://img/item.png")),
                tuple("enchantment", EMBLEM.toString(),
                        List.of("https://img/emblem.png")),
                tuple("spell", SPELL.toString(), List.of("https://img/spell.png")),
                tuple("arcana", ARCANA.toString(), List.of()));
        // A hero form the wiki has no picture of cannot be looked for.
        assertThat(things).extracting(Thing::id).doesNotContain(FORM.toString());
    }

    @Test
    void theReadingNamesCatalogueReferencesAndLeavesOutWhatItCannotName() {
        when(catalogs.read("VN", "vi-VN", null, null, false)).thenReturn(catalog());
        when(reader.read(eq(PICTURE), any(), eq(true))).thenReturn(new Reading(1280, 720, List.of(
                new Found("hero", HERO.toString(), 10, 20, 30, 30, 0.9, true,
                        List.of(new Alternative("hero", FORM.toString()), new Alternative("hero", "not-an-id")),
                        "icon", null, null),
                new Found("arcana", ARCANA.toString(), 5, 6, 70, 14, 0.97, true, List.of(), "text", "Hủy Diệt x10",
                        10),
                new Found("skin", HERO.toString(), 0, 0, 1, 1, 1, true, List.of(), "icon", null, null)), 2));

        var view = readings.read(PICTURE, "VN", "vi-VN", null, null, false, true, List.of(), List.of());

        assertThat(view.width()).isEqualTo(1280);
        assertThat(view.missingIcons()).isEqualTo(2);
        assertThat(view.found()).hasSize(2);
        assertThat(view.found().getFirst()).satisfies(found -> {
            assertThat(found.kind()).isEqualTo(Kind.HERO);
            assertThat(found.box()).isEqualTo(new ImageReadingView.Box(10, 20, 30, 30));
            assertThat(found.alternatives()).containsExactly(new ImageReadingView.Alternative(Kind.HERO, FORM));
            assertThat(found.source()).isEqualTo(Source.ICON);
        });
        assertThat(view.found().getLast()).satisfies(found -> {
            assertThat(found.source()).isEqualTo(Source.TEXT);
            assertThat(found.count()).isEqualTo(10);
        });
    }

    @Test
    void theGamesTeamsAreLookedForByLogoAndNameAndTheirPlayersByName() {
        var team = new TeamRecord(UUID.randomUUID(), new Team("sgp", "Saigon Phantom", "SGP", "VN",
                "https://img/sgp.png", List.of("Saigon Phantom Esports", " "), "https://img/sgp-dark.png"), "test");
        var player = new PlayerRecord(UUID.randomUUID(),
                new Player("fish", "Fish", "Nguyễn Văn A", "VN", null, List.of("FishVN")), "test");
        when(catalogs.read("VN", "vi-VN", null, null, false)).thenReturn(catalog());
        when(teams.findAllById(any())).thenReturn(List.of(team));
        when(players.findAllById(any())).thenReturn(List.of(player));
        when(reader.read(eq(PICTURE), any(), eq(true))).thenReturn(new Reading(1280, 720, List.of(
                new Found("player", player.getId().toString(), 5, 6, 70, 14, 0.97, true, List.of(), "text", "FISH",
                        null, false, "DRAGON"),
                new Found("hero", HERO.toString(), 10, 20, 30, 30, 0.9, true, List.of(), "icon", null, null, true,
                        null)),
                0));

        var view = readings.read(PICTURE, "VN", "vi-VN", null, null, false, true, List.of(team.getId()),
                List.of(player.getId()));

        verify(reader).read(eq(PICTURE), things.capture(), eq(true));
        assertThat(things.getValue()).filteredOn(thing -> !thing.kind().equals("hero") && !thing.kind().equals("item")
                && !thing.kind().equals("enchantment") && !thing.kind().equals("spell")
                && !thing.kind().equals("arcana"))
                .extracting(Thing::kind, Thing::name, Thing::names, Thing::icons).containsExactly(
                        tuple("team", "Saigon Phantom", List.of("SGP", "Saigon Phantom Esports"),
                                List.of("https://img/sgp.png", "https://img/sgp-dark.png")),
                        tuple("player", "Fish", List.of("FishVN"), List.of()));
        assertThat(view.found()).extracting(ImageReadingView.Found::kind, ImageReadingView.Found::lane,
                ImageReadingView.Found::grey).containsExactly(tuple(Kind.PLAYER, Lane.DRAGON, false),
                        tuple(Kind.HERO, null, true));
    }

    @Test
    void tooManyTeamsOrPlayersAreRefused() {
        var many = Stream.generate(UUID::randomUUID).limit(ImageReadings.MAX_TEAMS + 1).toList();

        assertThatThrownBy(() -> readings.read(PICTURE, "VN", "vi-VN", null, null, false, false, many, List.of()))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_INVALID_CONTENT));
        verifyNoInteractions(reader);
    }

    @Test
    void aServerWithoutAnImageReaderSaysSoBeforeReadingAnything() {
        var off = new ImageReadings(new ImageReaderSettings("", Duration.ofSeconds(5), 100), catalogs, reader, teams,
                players);

        assertThatThrownBy(() -> off.read(PICTURE, "VN", "vi-VN", null, null, false, false, List.of(), List.of()))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_IMAGE_READER_UNAVAILABLE));
        verifyNoInteractions(catalogs, reader);
    }

    @Test
    void anEmptyOrOversizedPictureIsRefused() {
        assertThatThrownBy(
                () -> readings.read(new byte[0], "VN", "vi-VN", null, null, false, false, List.of(), List.of()))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_INVALID_CONTENT));
        assertThatThrownBy(
                () -> readings.read(new byte[101], "VN", "vi-VN", null, null, false, false, List.of(), List.of()))
                .isInstanceOf(ApiException.class);
        verifyNoInteractions(reader);
    }

    @Test
    void aPictureTheReaderCannotReadAndAReaderThatIsAwayAreToldApart() {
        when(catalogs.read("VN", "vi-VN", null, null, false)).thenReturn(catalog());
        when(reader.read(any(), any(), anyBoolean())).thenThrow(new ImageReader.Refused("no picture"))
                .thenThrow(new ImageReader.Unavailable("down", null));
        assertThatThrownBy(() -> readings.read(PICTURE, "VN", "vi-VN", null, null, false, false, List.of(), List.of()))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_IMAGE_UNREADABLE));

        assertThatThrownBy(() -> readings.read(PICTURE, "VN", "vi-VN", null, null, false, false, List.of(), List.of()))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.getErrorCode())
                        .isEqualTo(TournamentErrorCode.TOURNAMENT_IMAGE_READER_UNAVAILABLE));
    }

    private static Catalog catalog() {
        return new Catalog(
                List.of(reference(HERO, "valhein", "https://img/valhein.png"), reference(FORM, "form", null)),
                List.of(reference(ITEM, "item", "https://img/item.png")),
                List.of(reference(ARCANA, "huy-diet", null)),
                List.of(reference(EMBLEM, "emblem", "https://img/emblem.png")),
                List.of(reference(SPELL, "spell", "https://img/spell.png")), null, List.of());
    }

    private static Reference reference(UUID id, String code, String icon) {
        return new Reference(id, code, code, icon, null, null, null, null, List.of(), false, null, null);
    }
}
