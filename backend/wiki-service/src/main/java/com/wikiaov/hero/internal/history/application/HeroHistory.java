package com.wikiaov.hero.internal.history.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.history.domain.HeroHistoryDatePrecision;
import com.wikiaov.hero.internal.history.domain.HeroHistoryKind;
import com.wikiaov.hero.internal.history.persistence.HeroHistoryEntryRepository;
import com.wikiaov.hero.internal.history.persistence.entity.HeroHistoryEntry;
import com.wikiaov.hero.internal.history.persistence.entity.HeroHistoryImage;
import com.wikiaov.hero.internal.history.persistence.entity.HeroHistoryText;
import com.wikiaov.hero.internal.release.application.HeroReleases;
import com.wikiaov.hero.internal.skins.persistence.SkinIdentityRepository;
import com.wikiaov.hero.internal.skins.persistence.entity.SkinIdentityRow;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import java.time.Clock;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A hero's memorable moments that patch notes do not hold (ADR-044): the hero it replaced, a former name, an old look
 * and other moments. Editors change them at once, without publishing the hero; the Wiki reads them beside the releases
 * and reworks it takes from the recorded patch changes.
 */
@Service
@Transactional(readOnly = true)
public class HeroHistory {
    /** The most pictures one moment shows. */
    public static final int MAX_IMAGES = 8;

    /** Pictures of a hero: its art, skins, skill icons, stickers, or anything filed as other. */
    private static final Set<MediaSemanticType> ACCEPTED = EnumSet.of(MediaSemanticType.HERO_HEAD,
            MediaSemanticType.HERO_PORTRAIT, MediaSemanticType.HERO_SPLASH, MediaSemanticType.HERO_SKIN_ART,
            MediaSemanticType.HERO_SKILL_ICON, MediaSemanticType.CHIBI_STICKER, MediaSemanticType.OTHER);
    private static final String WEB_ADDRESS = "https?://[^\\s]+";

    private final HeroHistoryEntryRepository entries;
    private final HeroStore store;
    private final HeroQueries queries;
    private final MediaAssets media;
    private final GameplayContexts contexts;
    private final HeroReleases releases;
    private final SkinIdentityRepository skins;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public HeroHistory(HeroHistoryEntryRepository entries, HeroStore store, HeroQueries queries, MediaAssets media,
            GameplayContexts contexts, HeroReleases releases, SkinIdentityRepository skins, CurrentActor actors,
            AuditLog audit, Clock clock) {
        this.entries = entries;
        this.store = store;
        this.queries = queries;
        this.media = media;
        this.contexts = contexts;
        this.releases = releases;
        this.skins = skins;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public HeroHistoryView.Admin read(UUID heroId) {
        store.requireHero(heroId);

        var rows = entries.findByHeroIdOrderByHappenedOnAscSortOrderAsc(heroId);
        var assets = media.findAll(assetIds(rows));

        return new HeroHistoryView.Admin(rows.stream().map(entry -> new HeroHistoryView.AdminEntry(entry.getId(),
                entry.getKind(), entry.getHappenedOn(), entry.getDatePrecision(), entry.getPatchVariantId(),
                entry.getFormerName(), entry.getSourceUrl(),
                entry.getTexts().stream().sorted(CatalogLocales.preference(null, HeroHistoryText::getLocale))
                        .map(text -> new HeroHistoryEntryCommand.Text(text.getLocale(), text.getTitle(),
                                text.getBody()))
                        .toList(),
                entry.getImages().stream().map(image -> new HeroHistoryView.AdminImage(image.getAssetId(),
                        image.getLabel(), image.getSkinKey(), assets.get(image.getAssetId()))).toList(),
                entry.getSortOrder(), entry.getVersion(), entry.getUpdatedAt())).toList());
    }

    /**
     * The moments of a hero readers can open, in the requested language with the usual fallback, and the hero's release
     * in the market read.
     */
    public HeroHistoryView.Public published(UUID heroId, String locale, String region) {
        if (!CatalogLocales.isValid(locale)) {
            throw HeroValidation.badQuery("Use a locale such as vi-VN or en-US.");
        }
        store.requireHero(heroId);
        if (queries.currentRevisionIds(Set.of(heroId), clock.instant()).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "The hero is not published.");
        }

        var rows = entries.findByHeroIdOrderByHappenedOnAscSortOrderAsc(heroId);
        var assets = media.findAll(assetIds(rows));

        List<HeroHistoryView.PublicEntry> items = new ArrayList<>();
        for (var entry : rows) {
            var text = CatalogLocales.pick(entry.getTexts(), locale, HeroHistoryText::getLocale);
            if (text == null) {
                continue;
            }
            var images = entry.getImages().stream()
                    .map(image -> publicImage(image, assets))
                    .filter(Objects::nonNull)
                    .toList();
            items.add(new HeroHistoryView.PublicEntry(entry.getId(), entry.getKind(), entry.getHappenedOn(),
                    entry.getDatePrecision(), entry.getPatchVariantId(), entry.getFormerName(), entry.getSourceUrl(),
                    text.getLocale(), text.getTitle(), text.getBody(), images));
        }
        return new HeroHistoryView.Public(items, releases.publishedHero(heroId, region));
    }

    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public UUID record(UUID heroId, HeroHistoryEntryCommand input) {
        store.lockHero(heroId);
        var details = details(heroId, input);

        var actor = actors.require();
        var entry = HeroHistoryEntry.record(UUID.randomUUID(), heroId, details, entries.lastSortOrder(heroId) + 1,
                actor.issuer(), actor.subject(), clock.instant());
        entries.saveAndFlush(entry);

        audit.record(new AuditEntry(actor, "HERO_HISTORY_ENTRY_RECORDED", CatalogAggregates.HERO, heroId, null, null,
                0L, null, Map.of("entryId", entry.getId(), "kind", details.kind().name())));
        return entry.getId();
    }

    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public HeroHistoryView.Saved revise(UUID heroId, UUID entryId, HeroHistoryEntryCommand input) {
        store.lockHero(heroId);
        var entry = require(heroId, entryId);
        if (input.expectedVersion() == null || entry.getVersion() != input.expectedVersion()) {
            throw new ApiException(HeroErrorCode.HERO_HISTORY_ENTRY_CONFLICT,
                    "The history entry changed. Reload before saving.");
        }
        var details = details(heroId, input);

        entry.revise(details, clock.instant());
        entries.saveAndFlush(entry);

        audit.record(new AuditEntry(actors.require(), "HERO_HISTORY_ENTRY_REVISED", CatalogAggregates.HERO, heroId,
                null, input.expectedVersion(), entry.getVersion(), null,
                Map.of("entryId", entryId, "kind", details.kind().name())));
        return new HeroHistoryView.Saved(entryId, entry.getVersion());
    }

    @Transactional
    @PreAuthorize("hasAuthority('hero:write')")
    public void remove(UUID heroId, UUID entryId, long expectedVersion) {
        store.lockHero(heroId);
        var entry = require(heroId, entryId);
        if (entry.getVersion() != expectedVersion) {
            throw new ApiException(HeroErrorCode.HERO_HISTORY_ENTRY_CONFLICT,
                    "The history entry changed. Reload before removing it.");
        }

        entries.delete(entry);
        entries.flush();

        audit.record(new AuditEntry(actors.require(), "HERO_HISTORY_ENTRY_REMOVED", CatalogAggregates.HERO, heroId,
                null, expectedVersion, null, null, Map.of("entryId", entryId)));
    }

    private HeroHistoryEntry require(UUID heroId, UUID entryId) {
        return entries.findByIdAndHeroId(entryId, heroId)
                .orElseThrow(() -> new ApiException(HeroErrorCode.HERO_HISTORY_ENTRY_NOT_FOUND,
                        "The moment is not in this hero's history."));
    }

    /** Checks what the editor sent and turns it into what the entry stores. */
    private HeroHistoryEntry.Details details(UUID heroId, HeroHistoryEntryCommand input) {
        String formerName = trimmed(input.formerName());
        if (input.kind().namesFormer() != (formerName != null)) {
            throw HeroValidation.invalid(input.kind().namesFormer()
                    ? "A replaced or renamed hero needs the former name."
                    : "Only a replaced or renamed hero has a former name.");
        }
        String sourceUrl = trimmed(input.sourceUrl());
        if (sourceUrl != null && !sourceUrl.matches(WEB_ADDRESS)) {
            throw HeroValidation.invalid("The source must be an http(s) link.");
        }
        if (input.patchVariantId() != null && contexts.findVariant(input.patchVariantId()).isEmpty()) {
            throw HeroValidation.invalid("The patch the moment belongs to does not exist.");
        }
        if (input.happenedOn() == null && input.kind() != HeroHistoryKind.NEW_LOOK) {
            throw HeroValidation.invalid("Only an old look may leave out when it happened.");
        }
        var precision = input.happenedOn() == null
                ? null
                : input.datePrecision() == null ? HeroHistoryDatePrecision.DAY : input.datePrecision();

        return new HeroHistoryEntry.Details(input.kind(), input.happenedOn(), precision, input.patchVariantId(),
                formerName, sourceUrl, texts(input.texts()), images(heroId, input.images()));
    }

    private static List<HeroHistoryText> texts(List<HeroHistoryEntryCommand.Text> input) {
        Set<String> locales = new HashSet<>();
        List<HeroHistoryText> texts = new ArrayList<>();
        for (var text : input) {
            HeroValidation.locale(text.locale());
            if (!locales.add(text.locale())) {
                throw HeroValidation.invalid("Each locale has one text.");
            }
            String body = text.body() == null ? "" : text.body().strip();
            texts.add(new HeroHistoryText(text.locale(), text.title().strip(), body));
        }
        return texts;
    }

    private List<HeroHistoryImage> images(UUID heroId, @Nullable List<HeroHistoryEntryCommand.Image> input) {
        if (input == null || input.isEmpty()) {
            return List.of();
        }

        Set<UUID> seen = new HashSet<>();
        var assets = media.findAll(input.stream().map(HeroHistoryEntryCommand.Image::assetId).toList());
        List<HeroHistoryImage> images = new ArrayList<>();
        for (var image : input) {
            if (!seen.add(image.assetId())) {
                throw HeroValidation.invalid("Each image appears once in a moment.");
            }
            var asset = assets.get(image.assetId());
            if (asset == null || !asset.usable()) {
                throw new ApiException(HeroErrorCode.HERO_INVALID_MEDIA,
                        "The image does not exist, is not active or has no file yet.");
            }
            if (!ACCEPTED.contains(asset.semanticType())) {
                throw new ApiException(HeroErrorCode.HERO_INVALID_MEDIA,
                        "A history image cannot be a " + asset.semanticType() + " asset.");
            }
            // A picture names a skin the hero has, so the Wiki can call it by that skin's name in each language.
            String skinKey = trimmed(image.skinKey());
            if (skinKey != null && !skins.existsById(new SkinIdentityRow.Key(heroId, skinKey))) {
                throw HeroValidation.invalid("The skin " + skinKey + " is not one of this hero's.");
            }
            images.add(new HeroHistoryImage(image.assetId(), trimmed(image.label()), skinKey));
        }
        return images;
    }

    private static HeroHistoryView.@Nullable PublicImage publicImage(HeroHistoryImage image,
            Map<UUID, MediaAssetReference> assets) {
        var asset = assets.get(image.getAssetId());
        return asset != null && asset.usable()
                ? new HeroHistoryView.PublicImage(image.getLabel(), image.getSkinKey(), asset)
                : null;
    }

    private static Set<UUID> assetIds(List<HeroHistoryEntry> rows) {
        Set<UUID> ids = new HashSet<>();
        rows.forEach(entry -> entry.getImages().forEach(image -> ids.add(image.getAssetId())));
        return ids;
    }

    private static @Nullable String trimmed(@Nullable String value) {
        String text = value == null ? "" : value.strip();
        return text.isEmpty() ? null : text;
    }
}
