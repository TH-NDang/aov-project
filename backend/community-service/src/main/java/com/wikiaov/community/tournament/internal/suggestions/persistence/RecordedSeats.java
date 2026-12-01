package com.wikiaov.community.tournament.internal.suggestions.persistence;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.ArcanaAllocation;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BuildStep;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.EnchantmentAllocation;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.EquipmentSnapshot;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout;
import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout.Emblem;
import com.wikiaov.community.tournament.internal.suggestions.domain.SeatLoadout.Stone;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.ObjectReader;
import tools.jackson.databind.json.JsonMapper;

/**
 * The loadouts players of the games that are not deleted were recorded with, as the recorder wrote them, published or
 * not. Native SQL because it takes the players out of the jsonb of each game.
 */
@Repository
public class RecordedSeats {
    /** A game is read again only once one of these changes; each game has one. */
    private static final String STAMPS = """
        SELECT CAST(id AS text), CAST(updated_at AS text) FROM tournament.game WHERE deleted_at IS NULL
        """;

    private static final String SEATS = """
        SELECT CAST(jsonb_build_object('gameId', g.id, 'at', g.updated_at, 'hero', p.hero, 'lane', p.lane,
                      'spell', p.spell, 'enchantments', p.enchantments->'entries', 'arcana', p.arcana->'entries',
                      'build', p.build, 'snapshots', p."equipmentSnapshots") AS text)
          FROM tournament.game g
         CROSS JOIN LATERAL jsonb_to_recordset(coalesce(g.content->'sides', '[]')) AS s(participants jsonb)
         CROSS JOIN LATERAL jsonb_to_recordset(coalesce(s.participants, '[]'))
               AS p(hero jsonb, lane text, spell jsonb, enchantments jsonb, arcana jsonb, build jsonb,
                    "equipmentSnapshots" jsonb)
         WHERE g.deleted_at IS NULL AND p.hero->>'id' IS NOT NULL
        """;

    /** Bound values of one statement stay well under what PostgreSQL takes. */
    private static final int IDS_PER_READ = 1000;

    private final EntityManager entities;
    /** Games keep fields their records later dropped. */
    private final ObjectReader rows;

    public RecordedSeats(EntityManager entities, JsonMapper json) {
        this.entities = entities;
        this.rows = json.readerFor(Row.class).without(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    /** When each game that is not deleted was last written, by its id. */
    public Map<UUID, String> stamps() {
        @SuppressWarnings("unchecked")
        List<Object[]> found = entities.createNativeQuery(STAMPS).getResultList();

        var stamps = new HashMap<UUID, String>();
        for (var row : found) {
            stamps.put(UUID.fromString(row[0].toString()), row[1].toString());
        }
        return stamps;
    }

    /** The players of every game that are not deleted and show something of their loadout. */
    public List<SeatLoadout> all() {
        return read(entities.createNativeQuery(SEATS).getResultList());
    }

    /** The players of these games that show something of their loadout. */
    public List<SeatLoadout> of(Collection<UUID> gameIds) {
        var ids = List.copyOf(gameIds);
        var seats = new ArrayList<SeatLoadout>();
        for (int from = 0; from < ids.size(); from += IDS_PER_READ) {
            var part = ids.subList(from, Math.min(ids.size(), from + IDS_PER_READ));
            seats.addAll(read(entities.createNativeQuery(SEATS + " AND g.id IN (:ids)").setParameter("ids", part)
                    .getResultList()));
        }
        return seats;
    }

    private List<SeatLoadout> read(List<?> found) {
        return found.stream().map(row -> rows.<Row>readValue(row.toString())).map(Row::loadout)
                .filter(SeatLoadout::shown).toList();
    }

    /** One player of a game as the query cuts it out. */
    record Row(
            UUID gameId,
            Instant at,
            Selection hero,
            @Nullable Lane lane,
            @Nullable Selection spell,
            @Nullable List<EnchantmentAllocation> enchantments,
            @Nullable List<ArcanaAllocation> arcana,
            @Nullable List<BuildStep> build,
            @Nullable List<EquipmentSnapshot> snapshots
    ) {
        private SeatLoadout loadout() {
            return new SeatLoadout(gameId, at, hero.id(), lane, spell == null ? null : spell.id(),
                    present(enchantments).filter(entry -> entry.selection() != null && entry.selection().id() != null)
                            .map(entry -> new Emblem(entry.selection().id(), entry.primary(), entry.tier())).toList(),
                    present(arcana).filter(entry -> entry.selection() != null && entry.selection().id() != null)
                            .map(entry -> new Stone(entry.selection().id(), entry.color(),
                                    Objects.requireNonNullElse(entry.count(), 0)))
                            .toList(),
                    items());
        }

        /** The items of the build; while nobody wrote one, those the inventory showed at any moment. */
        private List<UUID> items() {
            var built = present(build).map(BuildStep::item);
            var seen = present(snapshots).flatMap(snapshot -> snapshot.slots().stream())
                    .filter(slot -> slot.known()).map(slot -> slot.item());
            var items = new LinkedHashSet<UUID>();
            (build == null || build.isEmpty() ? seen : built).filter(Objects::nonNull).map(Selection::id)
                    .filter(Objects::nonNull).forEach(items::add);
            return List.copyOf(items);
        }

        private static <T> Stream<T> present(@Nullable List<T> values) {
            return values == null ? Stream.empty() : values.stream().filter(Objects::nonNull);
        }
    }
}
