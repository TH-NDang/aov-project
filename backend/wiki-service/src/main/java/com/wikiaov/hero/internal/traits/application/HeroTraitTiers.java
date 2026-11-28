package com.wikiaov.hero.internal.traits.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.domain.TraitLadder;
import com.wikiaov.hero.internal.traits.persistence.HeroTraitTierRepository;
import com.wikiaov.hero.internal.traits.persistence.entity.HeroTraitTierRow;
import com.wikiaov.platform.ApiException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The tiers editors give each trait in each hero's kit (ADR-039). A tier is a current value shown to readers as soon as
 * it is saved, like the stats every hero shares, so writing it needs {@code hero:write} and every change is audited.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class HeroTraitTiers {
    static final String AGGREGATE = "HERO_TRAIT_TIER";
    private static final int MAX_CHANGES = 200;

    private final HeroTraitStandings standings;
    private final HeroTraitTierRepository tiers;
    private final HeroIdentityRepository heroes;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    /** Every trait with its heroes in a market, as readers see them, and what the kits suggest for each. */
    public record Board(
            String region,
            List<TraitBoard> traits
    ) {
    }

    public record TraitBoard(
            String code,
            List<BoardHero> heroes
    ) {
    }

    /**
     * A hero on a trait's board.
     *
     * @param tier          the tier an editor gave, {@code null} when none
     * @param suggestedTier the tier the kit alone suggests
     * @param rank          the place readers see, {@code null} without a tier
     * @param skills        how many skills give the trait
     * @param passive       whether one of them is always on
     * @param control       the longest control the detail line names, in seconds
     * @param cooldown      the shortest level 1 cooldown of the active skills that give it, in seconds
     */
    public record BoardHero(
            UUID id,
            String code,
            Integer tier,
            int suggestedTier,
            Integer rank,
            int skills,
            boolean passive,
            BigDecimal control,
            BigDecimal cooldown
    ) {
    }

    /** Tier changes of one trait; each names the tier the editor saw, so a change made meanwhile is not lost. */
    public record SetTiers(
            List<TierChange> changes
    ) {
    }

    /**
     * @param tier         the new tier from 1 to 5, {@code null} to clear it
     * @param previousTier the tier the editor read, {@code null} when there was none
     */
    public record TierChange(
            UUID heroId,
            Integer tier,
            Integer previousTier
    ) {
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public Board board(String region) {
        return new Board(region, standings.read(region).entrySet().stream()
                .map(trait -> new TraitBoard(trait.getKey().name(), trait.getValue().stream().map(standing -> {
                    var entry = standing.entry();
                    var kit = entry.kit();
                    return new BoardHero(entry.heroId(), entry.heroCode(), entry.tier(), standing.suggested(),
                            standing.rank(), kit.skills(), kit.passive(), kit.control(), kit.cooldown());
                }).toList()))
                .toList());
    }

    @PreAuthorize("hasAuthority('hero:write')")
    public void set(TraitCode code, SetTiers input) {
        validate(code, input);

        Map<UUID, HeroTraitTierRow> current = new HashMap<>();
        tiers.findByTraitCode(code).forEach(row -> current.put(row.getHeroId(), row));
        for (var change : input.changes()) {
            var row = current.get(change.heroId());
            if (!Objects.equals(row == null ? null : row.getTier(), change.previousTier())) {
                throw new ApiException(HeroErrorCode.HERO_TRAIT_TIER_CONFLICT,
                        "The tiers of this trait have changed. Reload before saving.");
            }
        }

        var now = clock.instant();
        List<String> changed = new ArrayList<>();
        for (var change : input.changes()) {
            var row = current.get(change.heroId());
            if (Objects.equals(row == null ? null : row.getTier(), change.tier())) {
                continue;
            }
            if (change.tier() == null) {
                tiers.delete(row);
            } else {
                var saved = row == null ? HeroTraitTierRow.of(code, change.heroId()) : row;
                saved.setTier(change.tier());
                saved.setUpdatedAt(now);
                tiers.save(saved);
            }
            changed.add(change.heroId() + ":" + change.previousTier() + "->" + change.tier());
        }
        tiers.flush();

        if (!changed.isEmpty()) {
            audit.record(new AuditEntry(actors.require(), "HERO_TRAIT_TIERS_SET", AGGREGATE, aggregateId(code), null,
                    null, null, null, Map.of("traitCode", code.name(), "changes", changed)));
        }
    }

    /** One stable audit id per trait, as the tiers of a trait have no row of their own. */
    static UUID aggregateId(TraitCode code) {
        return UUID.nameUUIDFromBytes((AGGREGATE + ":" + code.name()).getBytes(StandardCharsets.UTF_8));
    }

    private void validate(TraitCode code, SetTiers input) {
        if (code == null || input == null || input.changes() == null || input.changes().isEmpty()
                || input.changes().size() > MAX_CHANGES) {
            throw invalid("Send from 1 to " + MAX_CHANGES + " tier changes of one trait.");
        }
        var ids = new HashSet<UUID>();
        for (var change : input.changes()) {
            if (change == null || change.heroId() == null || !ids.add(change.heroId())) {
                throw invalid("Each change names a different hero.");
            }
            if (!inRange(change.tier()) || !inRange(change.previousTier())) {
                throw invalid("A tier is a whole number from 1 to " + TraitLadder.TIERS + ".");
            }
        }
        if (heroes.findAllById(ids).size() != ids.size()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "A hero of the changes was not found.");
        }
    }

    private static boolean inRange(Integer tier) {
        return tier == null || tier >= 1 && tier <= TraitLadder.TIERS;
    }

    private static ApiException invalid(String message) {
        return new ApiException(HeroErrorCode.HERO_INVALID_CONTENT, message);
    }
}
