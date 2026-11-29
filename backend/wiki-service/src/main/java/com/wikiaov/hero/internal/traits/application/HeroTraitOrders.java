package com.wikiaov.hero.internal.traits.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.authoring.persistence.HeroIdentityRepository;
import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.persistence.HeroTraitOrderRepository;
import com.wikiaov.hero.internal.traits.persistence.entity.HeroTraitOrderRow;
import com.wikiaov.platform.ApiException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The order editors give the heroes of each trait (ADR-040). An order is a current value shown to readers as soon as it
 * is saved, like the stats every hero shares, so writing it needs {@code hero:write} and every save is audited.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class HeroTraitOrders {
    static final String AGGREGATE = "HERO_TRAIT_ORDER";
    private static final int MAX_HEROES = 200;

    private final HeroTraitStandings standings;
    private final HeroTraitOrderRepository orders;
    private final HeroIdentityRepository heroes;
    private final CurrentActor actors;
    private final AuditLog audit;
    private final Clock clock;

    /** Every trait with its heroes in a market, as readers see them. */
    public record Board(
            String region,
            List<TraitBoard> traits
    ) {
    }

    /**
     * @param revision names the saved order of the trait; a save sends it back so an order changed meanwhile is not lost
     * @param heroes   the heroes readers see with the trait: the placed ones in order, then the others as their kits
     *                 suggest
     */
    public record TraitBoard(
            String code,
            String revision,
            List<BoardHero> heroes
    ) {
    }

    /**
     * A hero on a trait's board.
     *
     * @param rank     the place readers see, {@code null} until the hero is placed
     * @param skills   the skills that give the trait, in the order the trait names them
     * @param control  the longest control the detail line names, in seconds
     * @param cooldown the shortest level 1 cooldown of the active skills that give it, in seconds
     */
    public record BoardHero(
            UUID id,
            String code,
            Integer rank,
            List<BoardSkill> skills,
            BigDecimal control,
            BigDecimal cooldown
    ) {
    }

    /**
     * A skill that gives the trait, so an editor sees which one without opening the hero.
     *
     * @param slot    where it sits in the kit as the game numbers it, 0 the passive; {@code null} when unknown
     * @param passive whether it is always on
     * @param name    its name in Vietnamese, or in its first language
     */
    public record BoardSkill(
            String key,
            Integer slot,
            boolean passive,
            String name
    ) {
    }

    /**
     * The whole order of one trait.
     *
     * @param heroes   the placed heroes, strongest first; a hero left out has no place
     * @param revision the revision of the order the editor read
     */
    public record SetOrder(
            List<UUID> heroes,
            String revision
    ) {
    }

    @PreAuthorize("hasAuthority('catalog:read')")
    @Transactional(readOnly = true)
    public Board board(String region) {
        Map<TraitCode, List<HeroTraitOrderRow>> saved = new EnumMap<>(TraitCode.class);
        orders.findAll().forEach(row -> saved.computeIfAbsent(row.getTraitCode(), code -> new ArrayList<>())
                .add(row));
        return new Board(region, standings.read(region, true).entrySet().stream()
                .map(trait -> new TraitBoard(trait.getKey().name(),
                        revision(saved.getOrDefault(trait.getKey(), List.of())),
                        trait.getValue().stream().map(standing -> {
                            var entry = standing.entry();
                            var kit = entry.kit();
                            var skills = kit.skills().stream().map(skill -> new BoardSkill(skill.key(), skill.slot(),
                                    skill.passive(), skill.name())).toList();
                            return new BoardHero(entry.heroId(), entry.heroCode(), standing.rank(), skills,
                                    kit.control(), kit.cooldown());
                        }).toList()))
                .toList());
    }

    /**
     * Replaces the order of a trait. Saved places of heroes the board no longer shows go too, so a hero that gets the
     * trait back waits for a new place among the heroes of that day.
     */
    @PreAuthorize("hasAuthority('hero:write')")
    public void set(TraitCode code, SetOrder input) {
        validate(code, input);

        var current = orders.findByTraitCode(code);
        if (!revision(current).equals(input.revision())) {
            throw new ApiException(HeroErrorCode.HERO_TRAIT_ORDER_CONFLICT,
                    "The order of this trait has changed. Reload before saving.");
        }
        var before = ordered(current);
        if (before.equals(input.heroes())) {
            return;
        }

        Map<UUID, HeroTraitOrderRow> rows = new HashMap<>();
        current.forEach(row -> rows.put(row.getHeroId(), row));
        var now = clock.instant();
        for (int place = 0; place < input.heroes().size(); place++) {
            var heroId = input.heroes().get(place);
            var row = rows.remove(heroId);
            if (row == null) {
                row = HeroTraitOrderRow.of(code, heroId);
            } else if (row.getPosition() == place + 1) {
                continue;
            }
            row.setPosition(place + 1);
            row.setUpdatedAt(now);
            orders.save(row);
        }
        orders.deleteAll(rows.values());
        orders.flush();

        audit.record(new AuditEntry(actors.require(), "HERO_TRAIT_ORDER_SET", AGGREGATE, aggregateId(code), null,
                null, null, null, Map.of("traitCode", code.name(), "before", strings(before),
                        "after", strings(input.heroes()))));
    }

    /** One stable audit id per trait, as the order of a trait has no row of its own. */
    static UUID aggregateId(TraitCode code) {
        return UUID.nameUUIDFromBytes((AGGREGATE + ":" + code.name()).getBytes(StandardCharsets.UTF_8));
    }

    /** Names a saved order: the same rows give the same revision, any change gives another. */
    static String revision(Collection<HeroTraitOrderRow> rows) {
        var text = rows.stream().sorted(Comparator.comparingInt(HeroTraitOrderRow::getPosition))
                .map(row -> row.getHeroId() + "@" + row.getPosition()).collect(Collectors.joining(","));
        return UUID.nameUUIDFromBytes(text.getBytes(StandardCharsets.UTF_8)).toString();
    }

    private static List<UUID> ordered(Collection<HeroTraitOrderRow> rows) {
        return rows.stream().sorted(Comparator.comparingInt(HeroTraitOrderRow::getPosition))
                .map(HeroTraitOrderRow::getHeroId).toList();
    }

    private static List<String> strings(List<UUID> ids) {
        return ids.stream().map(UUID::toString).toList();
    }

    private void validate(TraitCode code, SetOrder input) {
        if (code == null || input == null || input.heroes() == null || input.revision() == null) {
            throw invalid("Send the order of one trait with the revision it was read at.");
        }
        if (input.heroes().size() > MAX_HEROES) {
            throw invalid("An order holds at most " + MAX_HEROES + " heroes.");
        }
        var ids = new HashSet<UUID>();
        for (var heroId : input.heroes()) {
            if (heroId == null || !ids.add(heroId)) {
                throw invalid("Each place names a different hero.");
            }
        }
        if (!ids.isEmpty() && heroes.findAllById(ids).size() != ids.size()) {
            throw new ApiException(HeroErrorCode.HERO_NOT_FOUND, "A hero of the order was not found.");
        }
    }

    private static ApiException invalid(String message) {
        return new ApiException(HeroErrorCode.HERO_INVALID_CONTENT, message);
    }
}
