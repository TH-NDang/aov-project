package com.wikiaov.community.tournament.internal.imagereading.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.HeroPortrait;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.SkinHead;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Alternative;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Box;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Found;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Kind;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Source;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Thing;
import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;

/**
 * Reads a picture an editor captured in the match recorder (ADR-045): the heroes, items, emblems and spells of the
 * game's catalogue by their icons, a hero's skins included, banned heroes also by their portraits, the game's teams by
 * their logos, and arcana, teams and players by their names when the text is asked for. The answer names catalogue,
 * team and player references, so Admin places them like a pick from its own lists.
 */
@Service
public class ImageReadings {
    private static final Map<String, Kind> KINDS = Map.of("hero", Kind.HERO, "item", Kind.ITEM, "enchantment",
            Kind.ENCHANTMENT, "spell", Kind.SPELL, "arcana", Kind.ARCANA, "team", Kind.TEAM, "player", Kind.PLAYER);
    /** Two teams play a game; a few more leave room for a picture of a whole day. */
    static final int MAX_TEAMS = 4;
    static final int MAX_PLAYERS = 60;

    private final ImageReaderSettings settings;
    private final WikiCatalog catalogs;
    private final ImageReader reader;
    private final TeamRepository teams;
    private final PlayerRepository players;

    public ImageReadings(ImageReaderSettings settings, WikiCatalog catalogs, ImageReader reader, TeamRepository teams,
            PlayerRepository players) {
        this.settings = settings;
        this.catalogs = catalogs;
        this.reader = reader;
        this.teams = teams;
        this.players = players;
    }

    /**
     * Reads a picture with the catalogue of a game and, when given, the game's teams (found by logo and name) and the
     * players of their rosters (found by name, with the lane mark beside the name).
     */
    @PreAuthorize("hasAuthority('tournament:write')")
    public ImageReadingView read(byte[] image, String region, String locale, @Nullable UUID seasonId,
            @Nullable UUID patchVariantId, boolean includeUnscoped, boolean text, List<UUID> teamIds,
            List<UUID> playerIds) {
        if (!settings.enabled()) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_IMAGE_READER_UNAVAILABLE,
                    "Reading pictures is turned off on this server.");
        }
        if (image.length == 0 || image.length > settings.maxImageBytes()) {
            throw TournamentErrors.invalid("Send a picture of at most " + settings.maxImageBytes() + " bytes.");
        }
        if (teamIds.size() > MAX_TEAMS || playerIds.size() > MAX_PLAYERS) {
            throw TournamentErrors.invalid("Name at most " + MAX_TEAMS + " teams and " + MAX_PLAYERS + " players.");
        }

        var catalog = catalogs.read(region, locale, seasonId, patchVariantId, includeUnscoped);
        var things = things(catalog, catalogs.skinHeads(region), catalogs.heroPortraits(region));
        things.addAll(people(teamIds, playerIds));
        if (things.isEmpty()) {
            throw TournamentErrors.invalid("The catalogue of this game holds nothing to look for.");
        }

        ImageReader.Reading reading;
        try {
            reading = reader.read(image, things, text);
        } catch (ImageReader.Refused refused) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_IMAGE_UNREADABLE,
                    "The picture could not be read. Send a PNG, JPEG or WebP picture.");
        } catch (ImageReader.Unavailable unavailable) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_IMAGE_READER_UNAVAILABLE,
                    "The image reader cannot be reached. Try again in a moment.", unavailable);
        }
        return view(reading);
    }

    /**
     * Everything of the catalogue with an icon, a hero with its skins after its own head and with its portrait, and
     * arcana by name.
     */
    static List<Thing> things(Catalog catalog, List<SkinHead> skins, List<HeroPortrait> portraits) {
        var heroIds = new HashMap<UUID, Reference>();
        var heroCodes = new HashMap<String, Reference>();
        for (var hero : catalog.heroes()) {
            heroIds.put(hero.id(), hero);
            heroCodes.put(hero.code(), hero);
        }
        var heroSkins = new HashMap<UUID, LinkedHashSet<String>>();
        for (var skin : skins) {
            Reference hero = skin.heroId() == null ? null : heroIds.get(skin.heroId());
            if (hero == null && skin.heroCode() != null) {
                hero = heroCodes.get(skin.heroCode());
            }
            if (hero != null) {
                heroSkins.computeIfAbsent(hero.id(), ignored -> new LinkedHashSet<>()).add(skin.url());
            }
        }

        var heroPortraits = new HashMap<UUID, String>();
        for (var portrait : portraits) {
            heroPortraits.putIfAbsent(portrait.heroId(), portrait.url());
        }

        var things = new ArrayList<Thing>();
        for (var hero : catalog.heroes()) {
            String portrait = heroPortraits.get(hero.id());
            if (blank(hero.iconUrl()) && portrait == null) {
                continue;
            }
            // Skins only confirm a head that was found, so a hero without a head is looked for by its portrait alone.
            var icons = new LinkedHashSet<String>();
            if (!blank(hero.iconUrl())) {
                icons.add(hero.iconUrl());
                icons.addAll(heroSkins.getOrDefault(hero.id(), new LinkedHashSet<>()));
            }
            things.add(new Thing("hero", hero.id().toString(), hero.name(), List.of(), List.copyOf(icons), portrait));
        }
        addIcons(things, "item", catalog.items());
        addIcons(things, "enchantment", catalog.enchantments());
        addIcons(things, "spell", catalog.spells());
        for (var arcana : catalog.arcana()) {
            if (!blank(arcana.name()) && arcana.removedInPatch() == null) {
                things.add(new Thing("arcana", arcana.id().toString(), arcana.name(), List.of()));
            }
        }
        return things;
    }

    /** The teams by their logos and names, the players by their nicknames and the other names they go by. */
    private List<Thing> people(List<UUID> teamIds, List<UUID> playerIds) {
        var things = new ArrayList<Thing>();
        if (!teamIds.isEmpty()) {
            for (var row : teams.findAllById(new LinkedHashSet<>(teamIds))) {
                var team = row.getContent();
                var logos = Arrays.asList(team.logoUrl(), team.logoDarkUrl()).stream()
                        .filter(url -> !blank(url)).distinct().toList();
                things.add(new Thing("team", row.getId().toString(), team.name(),
                        names(team.shortName(), team.aliases()), logos));
            }
        }
        if (!playerIds.isEmpty()) {
            for (var row : players.findAllById(new LinkedHashSet<>(playerIds))) {
                var player = row.getContent();
                things.add(new Thing("player", row.getId().toString(), player.nickname(),
                        names(null, player.aliases()), List.of()));
            }
        }
        return things;
    }

    private static List<String> names(@Nullable String first, List<String> others) {
        var names = new LinkedHashSet<String>();
        if (!blank(first)) {
            names.add(first);
        }
        others.stream().filter(name -> !blank(name)).forEach(names::add);
        return List.copyOf(names);
    }

    /** Entries the game has removed are left out: a picture of a game today never shows them (ADR-065). */
    private static void addIcons(List<Thing> things, String kind, List<Reference> references) {
        for (var reference : references) {
            if (!blank(reference.iconUrl()) && reference.removedInPatch() == null) {
                things.add(new Thing(kind, reference.id().toString(), reference.name(),
                        List.of(reference.iconUrl())));
            }
        }
    }

    private static ImageReadingView view(ImageReader.Reading reading) {
        var found = new ArrayList<Found>();
        for (var thing : reading.found()) {
            Kind kind = kind(thing.kind());
            UUID id = uuid(thing.id());
            if (kind == null || id == null) {
                continue;
            }
            var alternatives = new ArrayList<Alternative>();
            for (var alternative : thing.alternatives()) {
                Kind other = kind(alternative.kind());
                UUID otherId = uuid(alternative.id());
                if (other != null && otherId != null) {
                    alternatives.add(new Alternative(other, otherId));
                }
            }
            found.add(new Found(kind, id, new Box(thing.x(), thing.y(), thing.width(), thing.height()), thing.score(),
                    thing.sure(), alternatives, "text".equals(thing.by()) ? Source.TEXT : Source.ICON, thing.text(),
                    thing.count(), thing.grey(), lane(thing.lane())));
        }
        return new ImageReadingView(reading.width(), reading.height(), found, reading.missingIcons());
    }

    private static @Nullable Lane lane(@Nullable String value) {
        return value == null
                ? null
                : Arrays.stream(Lane.values()).filter(lane -> lane.name().equals(value))
                        .findFirst().orElse(null);
    }

    private static @Nullable Kind kind(@Nullable String value) {
        return value == null ? null : KINDS.get(value);
    }

    private static @Nullable UUID uuid(@Nullable String value) {
        try {
            return value == null ? null : UUID.fromString(value);
        } catch (IllegalArgumentException notAnId) {
            return null;
        }
    }

    private static boolean blank(@Nullable String value) {
        return value == null || value.isBlank();
    }
}
