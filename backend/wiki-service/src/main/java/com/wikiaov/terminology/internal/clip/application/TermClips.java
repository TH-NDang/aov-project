package com.wikiaov.terminology.internal.clip.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import com.wikiaov.terminology.internal.application.ReferenceErrorCode;
import com.wikiaov.terminology.internal.clip.domain.ClipCaption;
import com.wikiaov.terminology.internal.clip.persistence.TermClipRepository;
import com.wikiaov.terminology.internal.clip.persistence.entity.TermClip;
import com.wikiaov.terminology.internal.slug.application.TermSlugs;
import com.wikiaov.terminology.internal.slug.persistence.TermSlugRepository;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The clips that show what glossary terms mean (ADR-070). A clip is editorial data beside the term: saving it takes
 * effect at once and leaves the reference settings, which every page of the Wiki reads, as they are.
 */
@Service
@Transactional(readOnly = true)
public class TermClips {
    private static final String AGGREGATE = "TERM_CLIP";

    private final TermClipRepository clips;
    private final TermSlugRepository terms;
    private final MediaAssets media;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public TermClips(TermClipRepository clips, TermSlugRepository terms, MediaAssets media, CurrentActor actors,
            AuditLog audit, Clock clock) {
        this.clips = clips;
        this.terms = terms;
        this.media = media;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    /** The clips of the terms the Wiki glossary lists; one whose files are gone is left out. */
    public TermClipView.Glossary glossary() {
        var stored = clips.findAll().stream().collect(Collectors.toMap(TermClip::getReferenceKey, clip -> clip));
        var assets = media.findAll(stored.values().stream()
                .flatMap(clip -> List.of(clip.getVideoAssetId(), clip.getStillAssetId()).stream()).toList());

        return new TermClipView.Glossary(terms.glossaryKeys(TermSlugs.TERM_KIND).stream().map(stored::get)
                .filter(Objects::nonNull).map(clip -> view(clip, assets)).filter(Objects::nonNull).toList());
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public TermClipView save(String referenceKey, SaveTermClipCommand input) {
        requireTerm(referenceKey);
        var clip = clips.findByReferenceKey(referenceKey).orElse(null);
        Long before = clip == null ? null : clip.getVersion();
        if (!Objects.equals(before, input.expectedVersion())) {
            throw changed();
        }
        requireWords(input.captions());
        var video = requireFile(input.videoAssetId(), "video/");
        var still = requireFile(input.stillAssetId(), "image/");

        var actor = actors.require();
        var saved = clip == null ? TermClip.of(referenceKey) : clip;
        saved.show(input.videoAssetId(), input.stillAssetId(), input.speed(), input.captions(), actor.issuer(),
                actor.subject(), clock.instant().truncatedTo(ChronoUnit.MICROS));
        try {
            clips.saveAndFlush(saved);
        } catch (DataIntegrityViolationException | OptimisticLockingFailureException raced) {
            throw changed();
        }

        audit.record(new AuditEntry(actor, "TERM_CLIP_SAVED", AGGREGATE, saved.getId(), null, before,
                saved.getVersion(), null, Map.of("referenceKey", referenceKey)));
        return new TermClipView(referenceKey, video.withoutSources(), still.withoutSources(), saved.getSpeed(),
                saved.getCaptions(), saved.getVersion());
    }

    /** Takes the clip off its term. The two files stay in media, where an editor can delete them. */
    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public void remove(String referenceKey, long expectedVersion) {
        var clip = clips.findByReferenceKey(referenceKey)
                .orElseThrow(() -> new ApiException(ReferenceErrorCode.REFERENCE_CLIP_NOT_FOUND,
                        "The term has no clip."));
        if (clip.getVersion() != expectedVersion) {
            throw changed();
        }

        clips.delete(clip);

        audit.record(new AuditEntry(actors.require(), "TERM_CLIP_REMOVED", AGGREGATE, clip.getId(), null,
                expectedVersion, null, null, Map.of("referenceKey", referenceKey)));
    }

    private void requireTerm(String referenceKey) {
        if (!terms.referenceKeys(TermSlugs.TERM_KIND).contains(referenceKey)) {
            throw new ApiException(ReferenceErrorCode.REFERENCE_TERM_NOT_FOUND,
                    "No glossary term has this reference key.");
        }
    }

    /** One text per language, and every language describes the same pictures. */
    private static void requireWords(List<ClipCaption> captions) {
        Set<String> locales = new HashSet<>();
        for (var caption : captions) {
            if (!locales.add(caption.locale())) {
                throw invalid("Each locale has one caption.");
            }
            if (caption.sides().size() != captions.getFirst().sides().size()) {
                throw invalid("Every locale must describe the same number of pictures.");
            }
        }
    }

    private MediaAssetReference requireFile(UUID assetId, String kind) {
        var asset = media.find(assetId).filter(MediaAssetReference::usable)
                .orElseThrow(() -> invalid("A file of the clip does not exist, is not active or has no bytes yet."));
        if (asset.semanticType() != MediaSemanticType.TERM_CLIP
                || !Objects.requireNonNull(asset.currentVersion()).mimeType().startsWith(kind)) {
            throw invalid("The clip needs a TERM_CLIP video and a TERM_CLIP picture.");
        }
        return asset;
    }

    private static @Nullable TermClipView view(TermClip clip, Map<UUID, MediaAssetReference> assets) {
        var video = assets.get(clip.getVideoAssetId());
        var still = assets.get(clip.getStillAssetId());
        return video == null || !video.usable() || still == null || !still.usable()
                ? null
                : new TermClipView(clip.getReferenceKey(), video.withoutSources(), still.withoutSources(),
                        clip.getSpeed(), clip.getCaptions(), clip.getVersion());
    }

    private static ApiException invalid(String detail) {
        return new ApiException(ReferenceErrorCode.REFERENCE_CLIP_INVALID, detail);
    }

    private static ApiException changed() {
        return new ApiException(ReferenceErrorCode.REFERENCE_VERSION_CONFLICT,
                "The term's clip has changed. Reload before saving.");
    }
}
