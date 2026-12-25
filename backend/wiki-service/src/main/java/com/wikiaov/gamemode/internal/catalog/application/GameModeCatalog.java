package com.wikiaov.gamemode.internal.catalog.application;

import com.wikiaov.gamemode.internal.application.GameModeCommands.CreateDraft;
import com.wikiaov.gamemode.internal.application.GameModeCommands.CreateMode;
import com.wikiaov.gamemode.internal.application.GameModeCommands.Mutation;
import com.wikiaov.gamemode.internal.application.GameModeCommands.Reorder;
import com.wikiaov.gamemode.internal.application.GameModeCommands.UpdateMode;
import com.wikiaov.gamemode.internal.application.GameModeErrorCode;
import com.wikiaov.gamemode.internal.application.GameModeImages;
import com.wikiaov.gamemode.internal.application.RevisionWorkflow;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.AdminMode;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.AdminSummary;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.Card;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.CardList;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.GuideState;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMode;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.Revision;
import com.wikiaov.gamemode.internal.catalog.domain.GameModeContentRules;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.GameModeRevisionRepository;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameMode;
import com.wikiaov.gamemode.internal.catalog.persistence.entity.GameModeRevision;
import com.wikiaov.gamemode.internal.domain.GameModeContent;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.gamemode.internal.domain.RevisionRecord;
import com.wikiaov.gamemode.internal.guide.persistence.AutoChessRevisionRepository;
import com.wikiaov.gamemode.internal.mapguide.persistence.MapGuideRevisionRepository;
import com.wikiaov.gamemode.internal.slug.application.GameModeSlugs;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.RevisionState;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Game mode catalog: admin drafts and publication, and the published catalog read by the Wiki. */
@Service
@Transactional
public class GameModeCatalog {
    private static final String AGGREGATE = "GAME_MODE";

    private final GameModeRepository modes;

    private final GameModeRevisionRepository revisions;

    private final AutoChessRevisionRepository guideRevisions;

    private final MapGuideRevisionRepository mapRevisions;

    private final GameModeImages images;

    private final RevisionWorkflow workflow;

    private final GameModeSlugs slugs;

    public GameModeCatalog(GameModeRepository modes, GameModeRevisionRepository revisions,
            AutoChessRevisionRepository guideRevisions, MapGuideRevisionRepository mapRevisions, GameModeImages images,
            RevisionWorkflow workflow, GameModeSlugs slugs) {
        this.modes = modes;
        this.revisions = revisions;
        this.guideRevisions = guideRevisions;
        this.mapRevisions = mapRevisions;
        this.images = images;
        this.workflow = workflow;
        this.slugs = slugs;
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public List<AdminSummary> adminList() {
        var all = modes.findAll();
        var byMode = revisions.findByStateNot(RevisionState.DISCARDED).stream()
                .collect(Collectors.groupingBy(GameModeRevision::getModeId));
        var guides = guideRevisions.findByStateNot(RevisionState.DISCARDED).stream()
                .collect(Collectors.groupingBy(r -> r.getModeId()));
        var maps = mapRevisions.findByStateNot(RevisionState.DISCARDED).stream()
                .collect(Collectors.groupingBy(r -> r.getModeId()));
        var art = images.hydrate(all.stream()
                .map(mode -> latest(byMode.getOrDefault(mode.getId(), List.of())))
                .filter(r -> r != null && r.getContent().artAssetId() != null)
                .map(r -> r.getContent().artAssetId()).toList());

        return all.stream().map(mode -> {
            var list = byMode.getOrDefault(mode.getId(), List.of());
            var published = newestPublished(list);
            var draft = list.stream().filter(r -> r.getState() == RevisionState.DRAFT).findFirst()
                    .orElse(null);
            var shown = draft != null ? draft : published;
            var content = shown == null ? null : shown.getContent();
            return new AdminSummary(mode.getId(), mode.getCode(), content == null ? mode.getCode() : content.name(),
                    content == null ? null : content.group(), mode.getDisplayOrder(),
                    content == null ? "NONE" : content.guideKind(),
                    content == null || content.artAssetId() == null ? null : art.get(content.artAssetId()),
                    Revision.of(published), Revision.of(draft),
                    state(guides.getOrDefault(mode.getId(), List.of())),
                    state(maps.getOrDefault(mode.getId(), List.of())));
        }).sorted(Comparator.comparing((AdminSummary s) -> s.group() == null ? "~" : s.group())
                .thenComparing(s -> s.order() == null ? Integer.MAX_VALUE : s.order())
                .thenComparing(AdminSummary::code)).toList();
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMode create(CreateMode input) {
        if (modes.findByCode(input.code()).isPresent()) {
            throw new ApiException(GameModeErrorCode.GAME_MODE_CODE_TAKEN, "The code is already in use.");
        }
        if (slugs.isSlug(input.code())) {
            throw new ApiException(GameModeErrorCode.GAME_MODE_CODE_TAKEN,
                    "The code is another game mode's public slug.");
        }
        var content = input.content() == null
                ? GameModeContent.initial(input.name(), input.group())
                : input.content();
        workflow.rejectInvalid(GameModeContentRules.validate(content));

        var actor = workflow.actor();
        var mode = new GameMode();
        mode.setId(UUID.randomUUID());
        mode.setCode(input.code());
        mode.setDisplayOrder(modes.nextDisplayOrder());
        mode.setCreatedAt(workflow.now());
        mode.setCreatedByIssuer(actor.issuer());
        mode.setCreatedBySubject(actor.subject());
        modes.saveAndFlush(mode);
        var draft = newRevision(mode, content, null, null);
        workflow.record("GAME_MODE_CREATED", AGGREGATE, mode.getId(), draft, null, null);

        return adminView(mode, draft);
    }

    /**
     * Places modes in the order given, for readers too: the place is no part of a revision. Modes left out keep theirs.
     */
    @PreAuthorize("hasAuthority('gamemode:publish')")
    public List<AdminSummary> reorder(Reorder input) {
        var ids = input.ids();
        if (Set.copyOf(ids).size() != ids.size()) {
            throw new ApiException(GameModeErrorCode.GAME_MODE_INVALID_CONTENT, "A mode is listed twice.");
        }

        // Locked in one order whatever the request says, so that two requests cannot wait for each other.
        var listed = ids.stream().sorted().map(this::lock).collect(Collectors.toMap(GameMode::getId,
                Function.identity()));
        for (int at = 0; at < ids.size(); at++) {
            var mode = listed.get(ids.get(at));
            int place = at + 1;
            if (!Objects.equals(mode.getDisplayOrder(), place)) {
                mode.setDisplayOrder(place);
                workflow.record("GAME_MODE_PLACED", AGGREGATE, mode.getId(), null, null, "Place " + place);
            }
        }

        return adminList();
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public AdminMode current(UUID id) {
        var mode = requireMode(id);
        var revision = revisions.findByModeIdAndState(id, RevisionState.DRAFT)
                .or(() -> revisions.findFirstByModeIdAndStateOrderByRevisionNoDesc(id, RevisionState.PUBLISHED))
                .orElseThrow(() -> new ApiException(GameModeErrorCode.GAME_MODE_REVISION_NOT_FOUND,
                        "The mode has no open draft or published revision."));
        return adminView(mode, revision);
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public List<Revision> history(UUID id) {
        requireMode(id);
        return revisions.findByModeIdOrderByRevisionNoDesc(id).stream().map(Revision::of).toList();
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public AdminMode revision(UUID id, UUID revisionId) {
        return adminView(requireMode(id), requireRevision(id, revisionId));
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMode createDraft(UUID id, CreateDraft input) {
        var mode = lock(id);
        var open = revisions.findByModeIdAndState(id, RevisionState.DRAFT);
        workflow.requireNoOpenDraft(open.isPresent(), open.map(GameModeRevision::getId).orElse(null));
        var source = revisions.findFirstByModeIdAndStateOrderByRevisionNoDesc(id, RevisionState.PUBLISHED)
                .or(() -> revisions.findByModeIdOrderByRevisionNoDesc(id).stream().findFirst())
                .orElse(null);

        var content = source == null ? GameModeContent.initial(mode.getCode(), null) : source.getContent();
        var draft = newRevision(mode, content,
                source != null && source.getState() == RevisionState.PUBLISHED ? source.getId() : null,
                input.changeNote());
        workflow.record("GAME_MODE_DRAFT_CREATED", AGGREGATE, id, draft, null, input.changeNote());

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMode update(UUID id, UUID revisionId, UpdateMode input) {
        var mode = lock(id);
        var draft = workflow.requireEditableDraft(requireRevision(id, revisionId), input.expectedVersion());
        workflow.rejectInvalid(GameModeContentRules.validate(input.content()));
        if (draft.getContent().equals(input.content())) {
            return adminView(mode, draft);
        }

        long before = draft.getVersion();
        draft.setContent(input.content());
        workflow.advance(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("GAME_MODE_DRAFT_UPDATED", AGGREGATE, id, draft, before, input.changeNote());

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:publish')")
    public AdminMode publish(UUID id, UUID revisionId, Mutation input) {
        var mode = lock(id);
        var draft = workflow.requireEditableDraft(requireRevision(id, revisionId), input.expectedVersion());
        var content = draft.getContent();
        workflow.rejectInvalid(GameModeContentRules.validate(content));
        workflow.rejectIncomplete(GameModeContentRules.missingFields(content));
        images.requirePublishable(expectedImages(content));
        draft.setContent(ModeTexts.withoutLeftovers(content));

        long before = draft.getVersion();
        workflow.publish(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("GAME_MODE_PUBLISHED", AGGREGATE, id, draft, before, input.changeNote());
        slugs.ensureMissing(List.of(id));

        return adminView(mode, draft);
    }

    @PreAuthorize("hasAuthority('gamemode:write')")
    public AdminMode discard(UUID id, UUID revisionId, Mutation input) {
        var mode = lock(id);
        var draft = workflow.requireEditableDraft(requireRevision(id, revisionId), input.expectedVersion());

        long before = draft.getVersion();
        workflow.discard(draft, input.changeNote());
        revisions.saveAndFlush(draft);
        workflow.record("GAME_MODE_DRAFT_DISCARDED", AGGREGATE, id, draft, before, input.changeNote());

        return adminView(mode, draft);
    }

    /** The published modes, in the words of {@code locale} where they have them. */
    @Transactional(readOnly = true)
    public CardList cards(String locale) {
        var published = revisions.latestPublished();
        var byId = modes.findAllById(published.stream().map(GameModeRevision::getModeId).toList()).stream()
                .collect(Collectors.toMap(GameMode::getId, Function.identity()));
        var guides = new HashSet<>(guideRevisions.publishedModeIds(byId.keySet()));
        var maps = new HashSet<>(mapRevisions.publishedModeIds(byId.keySet()));
        var art = images.hydrate(published.stream().map(r -> r.getContent().artAssetId())
                .filter(Objects::nonNull).toList());

        var cards = published.stream().map(revision -> {
            var content = revision.getContent();
            var mode = byId.get(revision.getModeId());
            var words = ModeTexts.reader(content, locale);
            return new Card(mode.getCode(), ModeTexts.localeOf(content, locale), words.apply(content.name()),
                    content.group(), mode.getDisplayOrder(), words.apply(content.summary()),
                    words.apply(content.playersLabel()), content.duration(), content.availability(),
                    content.guideKind(),
                    hasGuide(content, guides.contains(mode.getId())), maps.contains(mode.getId()),
                    content.artAssetId() == null ? null : art.get(content.artAssetId()), revision.getPublishedAt());
        }).sorted(Comparator.comparing((Card card) -> "PVP".equals(card.group()) ? 0 : 1)
                .thenComparing(card -> card.order() == null ? Integer.MAX_VALUE : card.order())
                .thenComparing(Card::name)).toList();
        return new CardList(cards);
    }

    @Transactional(readOnly = true)
    public PublicMode published(String code, String locale) {
        var mode = requireModeByCode(code);
        var revision = latestPublished(mode.getId()).orElseThrow(GameModeCatalog::notFound);
        var content = revision.getContent();
        boolean guide = !guideRevisions.publishedModeIds(List.of(mode.getId())).isEmpty();
        boolean map = !mapRevisions.publishedModeIds(List.of(mode.getId())).isEmpty();
        return new PublicMode(mode.getId(), mode.getCode(), ModeTexts.localeOf(content, locale),
                revision.getPublishedAt(), hasGuide(content, guide), map, ModeTexts.inLocale(content, locale),
                images.hydrate(GameModeContentRules.assets(content)));
    }

    /** For the guide and lineup services of this module. */
    public GameMode requireMode(UUID id) {
        return modes.findById(id).orElseThrow(GameModeCatalog::notFound);
    }

    public GameMode requireModeByCode(String code) {
        return modes.findByCode(code).orElseThrow(GameModeCatalog::notFound);
    }

    public GameMode lock(UUID id) {
        return modes.lockById(id).orElseThrow(GameModeCatalog::notFound);
    }

    public Optional<GameModeRevision> latestPublished(UUID modeId) {
        return revisions.findFirstByModeIdAndStateOrderByRevisionNoDesc(modeId, RevisionState.PUBLISHED);
    }

    /** The content editors are working on: the open draft, else the published revision. */
    public Optional<GameModeContent> workingContent(UUID modeId) {
        return revisions.findByModeIdAndState(modeId, RevisionState.DRAFT)
                .or(() -> latestPublished(modeId)).map(GameModeRevision::getContent);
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
            var scope = revision.getState() == RevisionState.DRAFT
                    ? MediaUsageScope.DRAFT
                    : newest.get(revision.getModeId()) == revision.getRevisionNo()
                            ? MediaUsageScope.CURRENT
                            : MediaUsageScope.HISTORICAL;
            var content = revision.getContent();
            if (content.artAssetId() != null) {
                usages.computeIfAbsent(content.artAssetId(), key -> new ArrayList<>())
                        .add(new MediaUsage("GAMEMODE", "GAME_MODE", revision.getModeId(), revision.getId(), "ART",
                                scope).named(content.name(), null));
            }
            for (var rule : content.rules()) {
                if (rule.imageAssetId() != null) {
                    usages.computeIfAbsent(rule.imageAssetId(), key -> new ArrayList<>())
                            .add(new MediaUsage("GAMEMODE", "GAME_MODE", revision.getModeId(), revision.getId(),
                                    "RULE_IMAGE", scope).named(content.name(), rule.title()));
                }
            }
            for (var item : content.specialItems()) {
                if (item.iconAssetId() != null) {
                    usages.computeIfAbsent(item.iconAssetId(), key -> new ArrayList<>())
                            .add(new MediaUsage("GAMEMODE", "GAME_MODE", revision.getModeId(), revision.getId(),
                                    "SPECIAL_ITEM_ICON", scope).named(content.name(), item.name()));
                }
            }
        }

        return usages;
    }

    /** The published and draft revisions of a guide or map, or null when it was never started. */
    private static GuideState state(List<? extends RevisionRecord> list) {
        if (list.isEmpty()) {
            return null;
        }
        var published = list.stream().filter(r -> r.getState() == RevisionState.PUBLISHED)
                .max(Comparator.comparingLong(RevisionRecord::getRevisionNo)).orElse(null);
        var draft = list.stream().filter(r -> r.getState() == RevisionState.DRAFT).findFirst().orElse(null);
        return new GuideState(Revision.of(published), Revision.of(draft));
    }

    private static boolean hasGuide(GameModeContent content, boolean guidePublished) {
        return guidePublished && "AUTO_CHESS".equals(content.guideKind());
    }

    private Map<UUID, Set<MediaSemanticType>> expectedImages(GameModeContent content) {
        var expected = new HashMap<UUID, Set<MediaSemanticType>>();
        if (content.artAssetId() != null) {
            expected.put(content.artAssetId(), GameModeImages.MODE_ART);
        }
        content.rules().forEach(rule -> {
            if (rule.imageAssetId() != null) {
                expected.put(rule.imageAssetId(), GameModeImages.MODE_ART);
            }
        });
        content.specialItems().forEach(item -> {
            if (item.iconAssetId() != null) {
                expected.put(item.iconAssetId(), GameModeImages.ICONS);
            }
        });
        return expected;
    }

    private GameModeRevision newRevision(GameMode mode, GameModeContent content, UUID sourceId, String note) {
        var actor = workflow.actor();
        var now = workflow.now();
        var revision = new GameModeRevision();
        revision.setId(UUID.randomUUID());
        revision.setModeId(mode.getId());
        revision.setRevisionNo(revisions.maxRevisionNo(mode.getId()) + 1);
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

    private GameModeRevision requireRevision(UUID id, UUID revisionId) {
        return revisions.findByIdAndModeId(revisionId, id).orElseThrow(
                () -> new ApiException(GameModeErrorCode.GAME_MODE_REVISION_NOT_FOUND, "The revision was not found."));
    }

    private AdminMode adminView(GameMode mode, GameModeRevision revision) {
        var content = revision.getContent();
        boolean published = latestPublished(mode.getId()).isPresent();
        return new AdminMode(mode.getId(), mode.getCode(), Revision.of(revision), published, content,
                GameModeContentRules.missingFields(content), images.hydrate(GameModeContentRules.assets(content)));
    }

    private static GameModeRevision latest(List<GameModeRevision> revisions) {
        return revisions.stream().max(Comparator.comparingLong(GameModeRevision::getRevisionNo)).orElse(null);
    }

    private static GameModeRevision newestPublished(List<GameModeRevision> revisions) {
        return revisions.stream().filter(r -> r.getState() == RevisionState.PUBLISHED)
                .max(Comparator.comparingLong(GameModeRevision::getRevisionNo)).orElse(null);
    }

    private static ApiException notFound() {
        return new ApiException(GameModeErrorCode.GAME_MODE_NOT_FOUND, "The game mode was not found.");
    }
}
