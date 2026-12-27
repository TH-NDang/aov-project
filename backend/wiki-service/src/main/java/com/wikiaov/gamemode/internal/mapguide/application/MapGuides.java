package com.wikiaov.gamemode.internal.mapguide.application;

import com.wikiaov.gamemode.internal.application.GameModeCommands.Mutation;
import com.wikiaov.gamemode.internal.application.GameModeErrorCode;
import com.wikiaov.gamemode.internal.application.GameModeImages;
import com.wikiaov.gamemode.internal.application.RevisionWorkflow;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.AdminMap;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMap;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.Revision;
import com.wikiaov.gamemode.internal.catalog.application.GameModeCatalog;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
import com.wikiaov.gamemode.internal.domain.MapGuideContent;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.gamemode.internal.domain.OutdatedWordings;
import com.wikiaov.gamemode.internal.domain.OutdatedWordings.Outdated;
import com.wikiaov.gamemode.internal.mapguide.domain.MapGuideContentRules;
import com.wikiaov.gamemode.internal.mapguide.persistence.MapGuideRevisionRepository;
import com.wikiaov.gamemode.internal.mapguide.persistence.entity.MapGuideRevision;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.RevisionState;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The battlefield map of a mode: admin drafts and publication, and the published map read by the Wiki. */
@Service
@Transactional
public class MapGuides {
    private static final String AGGREGATE = "MAP_GUIDE";

    private final GameModeCatalog catalog;

    private final MapGuideRevisionRepository revisions;

    private final GameModeImages images;

    private final RevisionWorkflow workflow;

    public MapGuides(GameModeCatalog catalog, MapGuideRevisionRepository revisions, GameModeImages images,
            RevisionWorkflow workflow) {
        this.catalog = catalog;
        this.revisions = revisions;
        this.images = images;
        this.workflow = workflow;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public AdminMap current(UUID modeId) {
        var mode = catalog.requireMode(modeId);
        var revision = revisions.findByModeIdAndState(modeId, RevisionState.DRAFT)
                .or(() -> latestPublished(modeId)).orElseThrow(MapGuides::mapNotFound);
        return adminView(mode, revision);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public List<Revision> history(UUID modeId) {
        catalog.requireMode(modeId);
        return revisions.findByModeIdOrderByRevisionNoDesc(modeId).stream().map(Revision::of).toList();
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public AdminMap revision(UUID modeId, UUID revisionId) {
        return adminView(catalog.requireMode(modeId), requireRevision(modeId, revisionId));
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMap createDraft(UUID modeId, CreateMapDraftCommand input) {
        var mode = catalog.lock(modeId);
        var open = revisions.findByModeIdAndState(modeId, RevisionState.DRAFT);
        workflow.requireNoOpenDraft(open.isPresent(), open.map(MapGuideRevision::getId).orElse(null));
        var published = latestPublished(modeId);

        MapGuideContent content;
        if (published.isPresent()) {
            if (input.content() != null) {
                throw new ApiException(GameModeErrorCode.GAME_MODE_CONFLICT,
                        "A published map exists; start from it instead of new content.");
            }
            content = published.get().getContent();
        } else {
            content = input.content() == null
                    ? revisions.findByModeIdOrderByRevisionNoDesc(modeId).stream().findFirst()
                            .map(MapGuideRevision::getContent).orElse(MapGuideContent.empty())
                    : input.content();
        }
        workflow.rejectInvalid(MapGuideContentRules.validate(content));

        var draft = newRevision(modeId, content, published.map(MapGuideRevision::getId).orElse(null),
                input.changeNote());
        workflow.record("MAP_GUIDE_DRAFT_CREATED", AGGREGATE, modeId, draft, null, input.changeNote());

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMap update(UUID modeId, UUID revisionId, UpdateMapCommand input) {
        var mode = catalog.lock(modeId);
        var draft = workflow.requireEditableDraft(requireRevision(modeId, revisionId), input.expectedVersion());
        var content = input.content();
        workflow.rejectInvalid(MapGuideContentRules.validate(content));
        if (draft.getContent().equals(content)) {
            return adminView(mode, draft);
        }

        long before = draft.getVersion();
        draft.setContent(content);
        workflow.advance(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("MAP_GUIDE_DRAFT_UPDATED", AGGREGATE, modeId, draft, before, input.changeNote());

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:publish')")
    public AdminMap publish(UUID modeId, UUID revisionId, Mutation input) {
        var mode = catalog.lock(modeId);
        var draft = workflow.requireEditableDraft(requireRevision(modeId, revisionId), input.expectedVersion());
        var content = draft.getContent();
        workflow.rejectInvalid(MapGuideContentRules.validate(content));
        workflow.rejectIncomplete(missingFields(content, outdated(modeId, content)));
        images.requirePublishable(expectedImages(content));
        draft.setContent(ModeTexts.withoutLeftovers(content));

        long before = draft.getVersion();
        workflow.publish(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("MAP_GUIDE_PUBLISHED", AGGREGATE, modeId, draft, before, input.changeNote());

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMap discard(UUID modeId, UUID revisionId, Mutation input) {
        var mode = catalog.lock(modeId);
        var draft = workflow.requireEditableDraft(requireRevision(modeId, revisionId), input.expectedVersion());

        long before = draft.getVersion();
        workflow.discard(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("MAP_GUIDE_DRAFT_DISCARDED", AGGREGATE, modeId, draft, before, input.changeNote());

        return adminView(mode, draft);
    }

    /** The published map of a published mode. */
    @Transactional(readOnly = true)
    public PublicMap published(String modeCode, String locale) {
        var mode = catalog.requireModeByCode(modeCode);
        var modeRevision = catalog.latestPublished(mode.getId()).orElseThrow(MapGuides::mapNotFound);
        var revision = latestPublished(mode.getId()).orElseThrow(MapGuides::mapNotFound);
        var content = revision.getContent();

        var modeContent = modeRevision.getContent();
        return new PublicMap(mode.getCode(), ModeTexts.reader(modeContent, locale).apply(modeContent.name()),
                ModeTexts.localeOf(content, locale), revision.getId(), revision.getPublishedAt(),
                ModeTexts.inLocale(content, locale),
                images.hydrate(MapGuideContentRules.assets(content)));
    }

    /** Rejects a picture the published map does not lay over its ground. */
    @Transactional(readOnly = true)
    public void requireReliefPicture(String modeCode, UUID assetId) {
        var mode = catalog.requireModeByCode(modeCode);
        catalog.latestPublished(mode.getId()).orElseThrow(MapGuides::mapNotFound);
        var content = latestPublished(mode.getId()).orElseThrow(MapGuides::mapNotFound).getContent();
        if (!MapGuideContentRules.reliefPictures(content).contains(assetId)) {
            throw new ApiException(GameModeErrorCode.GAME_MODE_MAP_NOT_FOUND, "The map has no such picture.");
        }
    }

    public List<MediaUsage> usages(UUID assetId) {
        return allUsages().getOrDefault(assetId, List.of());
    }

    public Map<UUID, List<MediaUsage>> allUsages() {
        var all = revisions.findByStateNot(RevisionState.DISCARDED);
        var newest = new HashMap<UUID, Long>();
        all.stream().filter(r -> r.getState() == RevisionState.PUBLISHED)
                .forEach(r -> newest.merge(r.getModeId(), r.getRevisionNo(), Math::max));

        var usages = new HashMap<UUID, List<MediaUsage>>();
        for (var revision : all) {
            var content = revision.getContent();
            var scope = revision.getState() == RevisionState.DRAFT
                    ? MediaUsageScope.DRAFT
                    : newest.get(revision.getModeId()) == revision.getRevisionNo()
                            ? MediaUsageScope.CURRENT
                            : MediaUsageScope.HISTORICAL;
            if (content.backgroundAssetId() != null) {
                use(usages, content.backgroundAssetId(), revision, "MAP_BACKGROUND", scope, content.name());
            }
            MapGuideContentRules.reliefPictures(content)
                    .forEach(id -> use(usages, id, revision, "MAP_RELIEF", scope, content.name()));
            for (var object : content.objects()) {
                if (object == null) {
                    continue;
                }
                if (object.iconAssetId() != null) {
                    use(usages, object.iconAssetId(), revision, "MAP_OBJECT_ICON", scope, object.name());
                }
                if (object.pictureAssetId() != null) {
                    use(usages, object.pictureAssetId(), revision, "MAP_OBJECT_PICTURE", scope, object.name());
                }
                if (object.redPictureAssetId() != null) {
                    use(usages, object.redPictureAssetId(), revision, "MAP_OBJECT_PICTURE", scope, object.name());
                }
            }
        }

        return usages;
    }

    private static void use(Map<UUID, List<MediaUsage>> usages, UUID assetId, MapGuideRevision revision, String role,
            MediaUsageScope scope, String name) {
        usages.computeIfAbsent(assetId, key -> new ArrayList<>()).add(new MediaUsage("GAMEMODE", AGGREGATE,
                revision.getModeId(), revision.getId(), role, scope).named(name, null));
    }

    private Optional<MapGuideRevision> latestPublished(UUID modeId) {
        return revisions.findFirstByModeIdAndStateOrderByRevisionNoDesc(modeId, RevisionState.PUBLISHED);
    }

    private static Map<UUID, Set<MediaSemanticType>> expectedImages(MapGuideContent content) {
        var expected = new HashMap<UUID, Set<MediaSemanticType>>();
        var art = new HashSet<>(MapGuideContentRules.pictures(content));
        art.addAll(MapGuideContentRules.reliefPictures(content));
        if (content.backgroundAssetId() != null) {
            art.add(content.backgroundAssetId());
        }
        art.forEach(id -> expected.put(id, GameModeImages.MODE_ART));
        // An asset used both as art and as an icon may be of either kind.
        MapGuideContentRules.icons(content).forEach(id -> expected.merge(id, GameModeImages.MAP_ICONS,
                (first, second) -> {
                    var both = new HashSet<>(first);
                    both.addAll(second);
                    return both;
                }));
        return expected;
    }

    private MapGuideRevision newRevision(UUID modeId, MapGuideContent content, UUID sourceId, String note) {
        var actor = workflow.actor();
        var now = workflow.now();
        var revision = new MapGuideRevision();
        revision.setId(UUID.randomUUID());
        revision.setModeId(modeId);
        revision.setRevisionNo(revisions.maxRevisionNo(modeId) + 1);
        revision.setState(RevisionState.DRAFT);
        revision.setVersion(1);
        revision.setContent(content);
        revision.setSourceRevisionId(sourceId);
        revision.setChangeNote(note);
        revision.setCreatedAt(now);
        revision.setCreatedByIssuer(actor.issuer());
        revision.setCreatedBySubject(actor.subject());

        revision.touch(actor.issuer(), actor.subject(), now);

        return revisions.saveAndFlush(revision);
    }

    private MapGuideRevision requireRevision(UUID modeId, UUID revisionId) {
        return revisions.findByIdAndModeId(revisionId, modeId).orElseThrow(
                () -> new ApiException(GameModeErrorCode.GAME_MODE_REVISION_NOT_FOUND, "The revision was not found."));
    }

    private AdminMap adminView(GameMode mode, MapGuideRevision revision) {
        var content = revision.getContent();
        var outdated = revision.getState() == RevisionState.DRAFT
                ? outdated(mode.getId(), content)
                : List.<Outdated>of();
        return new AdminMap(mode.getId(), mode.getCode(), Revision.of(revision),
                latestPublished(mode.getId()).isPresent(), content, missingFields(content, outdated), outdated,
                images.hydrate(MapGuideContentRules.assets(content)));
    }

    private List<Outdated> outdated(UUID modeId, MapGuideContent content) {
        return latestPublished(modeId).map(before -> OutdatedWordings.between(before.getContent(), content))
                .orElse(List.of());
    }

    /** What publishing waits for: the required fields, then the texts the game changed since they were reworded. */
    private static List<String> missingFields(MapGuideContent content, List<Outdated> outdated) {
        return Stream.concat(MapGuideContentRules.missingFields(content).stream(),
                outdated.stream().map(Outdated::path)).toList();
    }

    private static ApiException mapNotFound() {
        return new ApiException(GameModeErrorCode.GAME_MODE_MAP_NOT_FOUND, "The mode has no published map.");
    }
}
