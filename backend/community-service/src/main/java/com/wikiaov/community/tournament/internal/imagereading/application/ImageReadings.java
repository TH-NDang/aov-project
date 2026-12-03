package com.wikiaov.community.tournament.internal.imagereading.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.catalog.application.WikiCatalog;
import com.wikiaov.community.tournament.internal.catalog.application.port.WikiCatalogSource.SkinHead;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Alternative;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Box;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Found;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Kind;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView.Source;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader;
import com.wikiaov.community.tournament.internal.imagereading.application.port.ImageReader.Thing;
import java.util.ArrayList;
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
 * game's catalogue by their icons, a hero's skins included, and arcana by their names when the text is asked for. The
 * answer names catalogue references, so Admin places them like a pick from its own lists.
 */
@Service
public class ImageReadings {
    private static final Map<String, Kind> KINDS = Map.of("hero", Kind.HERO, "item", Kind.ITEM, "enchantment",
            Kind.ENCHANTMENT, "spell", Kind.SPELL, "arcana", Kind.ARCANA);

    private final ImageReaderSettings settings;
    private final WikiCatalog catalogs;
    private final ImageReader reader;

    public ImageReadings(ImageReaderSettings settings, WikiCatalog catalogs, ImageReader reader) {
        this.settings = settings;
        this.catalogs = catalogs;
        this.reader = reader;
    }

    @PreAuthorize("hasAuthority('tournament:write')")
    public ImageReadingView read(byte[] image, String region, String locale, @Nullable UUID seasonId,
            @Nullable UUID patchVariantId, boolean includeUnscoped, boolean text) {
        if (!settings.enabled()) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_IMAGE_READER_UNAVAILABLE,
                    "Reading pictures is turned off on this server.");
        }
        if (image.length == 0 || image.length > settings.maxImageBytes()) {
            throw TournamentErrors.invalid("Send a picture of at most " + settings.maxImageBytes() + " bytes.");
        }

        var catalog = catalogs.read(region, locale, seasonId, patchVariantId, includeUnscoped);
        var things = things(catalog, catalogs.skinHeads(region));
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

    /** Everything of the catalogue with an icon, a hero with its skins after its own head, and arcana by name. */
    static List<Thing> things(Catalog catalog, List<SkinHead> skins) {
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

        var things = new ArrayList<Thing>();
        for (var hero : catalog.heroes()) {
            if (blank(hero.iconUrl())) {
                continue;
            }
            var icons = new LinkedHashSet<String>();
            icons.add(hero.iconUrl());
            icons.addAll(heroSkins.getOrDefault(hero.id(), new LinkedHashSet<>()));
            things.add(new Thing("hero", hero.id().toString(), hero.name(), List.copyOf(icons)));
        }
        addIcons(things, "item", catalog.items());
        addIcons(things, "enchantment", catalog.enchantments());
        addIcons(things, "spell", catalog.spells());
        for (var arcana : catalog.arcana()) {
            if (!blank(arcana.name())) {
                things.add(new Thing("arcana", arcana.id().toString(), arcana.name(), List.of()));
            }
        }
        return things;
    }

    private static void addIcons(List<Thing> things, String kind, List<Reference> references) {
        for (var reference : references) {
            if (!blank(reference.iconUrl())) {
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
                    thing.count()));
        }
        return new ImageReadingView(reading.width(), reading.height(), found, reading.missingIcons());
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
