package com.wikiaov.hero.internal.skilldemo.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.skilldemo.persistence.SkillDemoRepository;
import com.wikiaov.hero.internal.skilldemo.persistence.entity.SkillDemo;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The clips filmed in the game that show a hero's abilities (ADR-095). They are editorial data beside the hero, like
 * the lines of its skin panels: saving one takes effect at once, without a draft.
 */
@Service
@Transactional(readOnly = true)
public class SkillDemos {
    private static final String AGGREGATE = "HERO_SKILL_DEMO";
    private static final String KEY = "[a-z0-9]+(-[a-z0-9]+)*";
    private static final int MAX_KEY = 64;

    private final SkillDemoRepository demos;
    private final HeroIdentityRepository heroes;
    private final HeroQueries queries;
    private final MediaAssets media;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    public SkillDemos(SkillDemoRepository demos, HeroIdentityRepository heroes, HeroQueries queries, MediaAssets media,
            CurrentActor actors, AuditLog audit, Clock clock) {
        this.demos = demos;
        this.heroes = heroes;
        this.queries = queries;
        this.media = media;
        this.actors = actors;
        this.audit = audit;
        this.clock = clock;
    }

    /** What readers see for one published hero; a clip whose files are gone is left out. */
    public SkillDemoView.Public published(UUID heroId) {
        if (queries.currentRevisionIds(Set.of(heroId), clock.instant()).isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "The hero is not published.");
        }

        var stored = demos.findByHeroIdOrderByPositionAscDemoKeyAsc(heroId);
        var assets = media.findAll(stored.stream()
                .flatMap(demo -> Stream.of(demo.getVideoAssetId(), demo.getStillAssetId())).toList());

        return new SkillDemoView.Public(
                stored.stream().map(demo -> shown(demo, assets)).filter(Objects::nonNull).toList());
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    public SkillDemoView.Admin admin(UUID heroId) {
        requireHero(heroId);
        return new SkillDemoView.Admin(
                demos.findByHeroIdOrderByPositionAscDemoKeyAsc(heroId).stream().map(SkillDemos::item).toList());
    }

    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public SkillDemoView.Item save(UUID heroId, String key, SaveSkillDemoCommand input) {
        requireHero(heroId);
        if (key.length() > MAX_KEY || !key.matches(KEY)) {
            throw HeroValidation.invalid("A clip's key is lower-case words and digits joined by hyphens.");
        }
        var existing = demos.findByHeroIdAndDemoKey(heroId, key).orElse(null);
        Long before = existing == null ? null : existing.getVersion();
        if (!Objects.equals(before, input.expectedVersion())) {
            throw changed();
        }
        SkillDemoRules.requireSituations(input.cases(), input.durationSeconds());
        requireFile(input.videoAssetId(), "video/");
        requireFile(input.stillAssetId(), "image/");

        var actor = actors.require();
        var demo = existing == null ? SkillDemo.of(heroId, key) : existing;
        demo.place(input.skillKey(), input.position());
        demo.show(input.videoAssetId(), input.stillAssetId(), input.durationSeconds(), input.cases());
        demo.savedBy(actor.issuer(), actor.subject(), clock.instant().truncatedTo(ChronoUnit.MICROS));
        try {
            demos.saveAndFlush(demo);
        } catch (DataIntegrityViolationException | OptimisticLockingFailureException raced) {
            throw changed();
        }

        audit.record(new AuditEntry(actor, "HERO_SKILL_DEMO_SAVED", AGGREGATE, heroId, null, before,
                demo.getVersion(), null, Map.of("key", key, "cases", input.cases().size())));
        return item(demo);
    }

    /** Takes a clip off the hero. The two files stay in media, where an editor can delete them. */
    @PreAuthorize("hasAuthority('hero:write')")
    @Transactional
    public void remove(UUID heroId, String key, long expectedVersion) {
        var demo = demos.findByHeroIdAndDemoKey(heroId, key)
                .orElseThrow(() -> new ApiException(HeroErrorCode.HERO_SKILL_DEMO_NOT_FOUND,
                        "The hero has no such clip."));
        if (demo.getVersion() != expectedVersion) {
            throw changed();
        }

        demos.delete(demo);

        audit.record(new AuditEntry(actors.require(), "HERO_SKILL_DEMO_REMOVED", AGGREGATE, heroId, null,
                expectedVersion, null, null, Map.of("key", key)));
    }

    private void requireHero(UUID heroId) {
        if (!heroes.existsById(heroId)) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "Hero was not found.");
        }
    }

    private void requireFile(UUID assetId, String kind) {
        var usable = media.find(assetId).filter(MediaAssetReference::usable)
                .filter(asset -> asset.semanticType() == MediaSemanticType.SKILL_DEMO)
                .filter(asset -> Objects.requireNonNull(asset.currentVersion()).mimeType().startsWith(kind));
        if (usable.isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_INVALID_MEDIA,
                    "The clip needs an active SKILL_DEMO video and an active SKILL_DEMO picture.");
        }
    }

    private static SkillDemoView.@Nullable PublicDemo shown(SkillDemo demo, Map<UUID, MediaAssetReference> assets) {
        var video = assets.get(demo.getVideoAssetId());
        var still = assets.get(demo.getStillAssetId());
        return video == null || !video.usable() || still == null || !still.usable()
                ? null
                : new SkillDemoView.PublicDemo(demo.getDemoKey(), demo.getSkillKey(), demo.getDurationSeconds(),
                        video.withoutSources(), still.withoutSources(), demo.getCases());
    }

    private static SkillDemoView.Item item(SkillDemo demo) {
        return new SkillDemoView.Item(demo.getDemoKey(), demo.getSkillKey(), demo.getPosition(),
                demo.getDurationSeconds(), demo.getVideoAssetId(), demo.getStillAssetId(), demo.getCases(),
                demo.getVersion(), demo.getUpdatedAt());
    }

    private static ApiException changed() {
        return new ApiException(HeroErrorCode.HERO_SKILL_DEMO_CONFLICT,
                "The hero's clip has changed. Reload before saving.");
    }
}
