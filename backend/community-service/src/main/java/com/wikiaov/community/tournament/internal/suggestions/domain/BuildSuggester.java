package com.wikiaov.community.tournament.internal.suggestions.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Basis;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Combo;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Part;
import com.wikiaov.community.tournament.internal.suggestions.domain.BuildSuggestion.Pick;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.ToDoubleFunction;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Suggests the spell, emblems, arcana and items of a hero from what players took in recorded games. Each part is read on
 * its own from the first source that holds any of it: the games of the hero itself; else those of the heroes most like
 * it ({@link HeroKit#likeness}), each counted by how alike it is; else those of any hero of one of its classes or played
 * in its lane. Picks are ranked by how many players took them, then by the latest game.
 */
public final class BuildSuggester {
    /** Heroes at least this alike are related. */
    static final double RELATED_LIKENESS = 0.6;
    /** The related heroes read: the closest of those whose players showed the part. */
    static final int RELATED_HEROES = 8;
    private static final int COMBOS = 2;
    private static final int EMBLEMS_PER_SET = 5;
    private static final int MAIN_EMBLEMS = 3;
    private static final int STONES_PER_PAGE = 30;

    /** The parts of a loadout and how many picks of each are kept. */
    private enum Kind {
        SPELLS(4),
        ENCHANTMENTS(15),
        ARCANA(9),
        ITEMS(12);

        private final int kept;

        Kind(int kept) {
            this.kept = kept;
        }
    }

    /** A part as one player took it: what it is, the slot or colour it was in and how many. */
    private record Taken(
            String key,
            UUID id,
            @Nullable Boolean primary,
            @Nullable Integer tier,
            @Nullable String color,
            @Nullable Integer count
    ) {
        private Pick pick(int games, @Nullable Integer usualCount) {
            return new Pick(id, games, primary, tier, color, usualCount);
        }
    }

    /** A player who showed a part, and what of it they took. */
    private record Shown(
            SeatLoadout seat,
            List<Taken> taken
    ) {
    }

    private final UUID heroId;
    private final @Nullable Lane lane;
    private final List<SeatLoadout> seats;
    private final Map<UUID, HeroKit> kits;
    private final SuggestionPool pool;
    private final @Nullable HeroKit kit;

    private BuildSuggester(UUID heroId, @Nullable Lane lane, Collection<SeatLoadout> seats, Map<UUID, HeroKit> kits,
            SuggestionPool pool) {
        this.heroId = heroId;
        this.lane = lane;
        this.seats = List.copyOf(seats);
        this.kits = Map.copyOf(kits);
        this.pool = pool;
        this.kit = kits.get(heroId);
    }

    /**
     * What the hero is likely to take in {@code lane}, from {@code seats}. {@code kits} describe the heroes by id; a hero
     * without one is never related, and the lane alone matches the players of the last source.
     */
    public static BuildSuggestion suggest(UUID heroId, @Nullable Lane lane, Collection<SeatLoadout> seats,
            Map<UUID, HeroKit> kits, SuggestionPool pool) {
        var suggester = new BuildSuggester(heroId, lane, seats, kits, pool);
        var roles = suggester.kit == null ? List.<String>of() : suggester.kit.roles().stream().sorted().toList();

        return new BuildSuggestion(heroId, lane, roles, suggester.part(Kind.SPELLS),
                suggester.part(Kind.ENCHANTMENTS), suggester.part(Kind.ARCANA), suggester.part(Kind.ITEMS));
    }

    private Part part(Kind kind) {
        var shown = new ArrayList<Shown>();
        for (var seat : seats) {
            var taken = taken(kind, seat);
            if (!taken.isEmpty()) {
                shown.add(new Shown(seat, taken));
            }
        }

        var own = tally(kind, shown, seat -> seat.heroId().equals(heroId) ? 1 : 0);
        if (own.games > 0) {
            return own.part(Basis.HERO, List.of(heroId));
        }

        var related = related(shown);
        if (!related.isEmpty()) {
            return tally(kind, shown, seat -> related.getOrDefault(seat.heroId(), 0.0)).part(Basis.RELATED,
                    List.copyOf(related.keySet()));
        }

        var nature = tally(kind, shown, this::nature);
        return nature.games > 0 ? nature.part(Basis.NATURE, List.of()) : Part.NONE;
    }

    /** The heroes like this one whose players showed the part, the closest first, with how alike each is. */
    private Map<UUID, Double> related(List<Shown> shown) {
        if (kit == null) {
            return Map.of();
        }

        return shown.stream().map(entry -> entry.seat().heroId()).filter(id -> !id.equals(heroId)).distinct()
                .map(kits::get).filter(Objects::nonNull)
                .map(other -> Map.entry(other.heroId(), kit.likeness(other)))
                .filter(entry -> entry.getValue() >= RELATED_LIKENESS)
                .sorted(Map.Entry.<UUID, Double>comparingByValue().reversed()
                        .thenComparing(entry -> entry.getKey().toString()))
                .limit(RELATED_HEROES)
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (one, other) -> one,
                        LinkedHashMap::new));
    }

    /** One for a hero sharing a class with this one, one more for the same lane; nothing for anyone else. */
    private double nature(SeatLoadout seat) {
        double weight = 0;
        var other = kits.get(seat.heroId());
        if (kit != null && other != null && kit.sharesRole(other)) {
            weight += 1;
        }
        if (lane != null && lane == seat.lane()) {
            weight += 1;
        }
        return weight;
    }

    private Tally tally(Kind kind, List<Shown> shown, ToDoubleFunction<SeatLoadout> weight) {
        var tally = new Tally(kind);
        for (var entry : shown) {
            double counted = weight.applyAsDouble(entry.seat());
            if (counted > 0) {
                tally.add(entry.seat(), entry.taken(), counted);
            }
        }
        return tally;
    }

    /** What of a part the player took and the pool holds, each once. */
    private List<Taken> taken(Kind kind, SeatLoadout seat) {
        var taken = new LinkedHashMap<String, Taken>();
        switch (kind) {
            case SPELLS -> {
                if (seat.spell() != null && pool.spells().contains(seat.spell())) {
                    taken.put(seat.spell().toString(), new Taken(seat.spell().toString(), seat.spell(), null, null,
                            null, null));
                }
            }
            case ENCHANTMENTS -> seat.enchantments().stream()
                    .filter(emblem -> pool.enchantments().contains(emblem.id()))
                    .forEach(emblem -> {
                        String key = emblem.id() + (emblem.primary() ? ":main" : ":sub");
                        taken.putIfAbsent(key, new Taken(key, emblem.id(), emblem.primary(), emblem.tier(), null,
                                null));
                    });
            case ARCANA -> seat.arcana().stream()
                    .filter(stone -> stone.count() > 0 && pool.arcana().contains(stone.id()))
                    .forEach(stone -> taken.merge(stone.id().toString(),
                            new Taken(stone.id().toString(), stone.id(), null, null, stone.color(), stone.count()),
                            (one, more) -> new Taken(one.key(), one.id(), null, null, one.color(),
                                    one.count() + more.count())));
            case ITEMS -> seat.items().stream().filter(pool.items()::contains)
                    .forEach(item -> taken.putIfAbsent(item.toString(),
                            new Taken(item.toString(), item, null, null, null, null)));
        }
        return List.copyOf(taken.values());
    }

    /** The whole set or page a player took, in a fixed order, or null where it is not whole. */
    private static @Nullable List<Taken> whole(Kind kind, List<Taken> taken) {
        boolean whole = switch (kind) {
            case ENCHANTMENTS -> taken.size() == EMBLEMS_PER_SET
                    && taken.stream().filter(part -> Boolean.TRUE.equals(part.primary())).count() == MAIN_EMBLEMS;
            case ARCANA -> taken.stream().mapToInt(part -> Objects.requireNonNullElse(part.count(), 0))
                    .sum() == STONES_PER_PAGE;
            case SPELLS, ITEMS -> false;
        };
        if (!whole) {
            return null;
        }

        return taken.stream().sorted(Comparator.comparing((Taken part) -> !Boolean.TRUE.equals(part.primary()))
                .thenComparing(part -> Objects.requireNonNullElse(part.tier(), 0))
                .thenComparing(part -> Objects.requireNonNullElse(part.color(), ""))
                .thenComparing(Taken::key)).toList();
    }

    /** How often something was taken: the players, their weight and the latest game. */
    private static final class Count<T> {
        private final String key;
        private final T sample;
        private final Map<Integer, Integer> counts = new HashMap<>();
        private double score;
        private int games;
        private Instant last = Instant.MIN;

        private Count(String key, T sample) {
            this.key = key;
            this.sample = sample;
        }

        private void add(double weight, Instant at, @Nullable Integer count) {
            score += weight;
            games++;
            last = at.isAfter(last) ? at : last;
            if (count != null) {
                counts.merge(count, 1, Integer::sum);
            }
        }

        /** The number most players took, the larger one between two as common. */
        private @Nullable Integer usualCount() {
            return counts.entrySet().stream()
                    .max(Map.Entry.<Integer, Integer>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
                    .map(Map.Entry::getKey).orElse(null);
        }

        private static <T> Comparator<Count<T>> mostTakenFirst() {
            return Comparator.<Count<T>>comparingDouble(count -> count.score).reversed()
                    .thenComparing(Comparator.<Count<T>>comparingInt(count -> count.games).reversed())
                    .thenComparing(Comparator.<Count<T>, Instant>comparing(count -> count.last).reversed())
                    .thenComparing(count -> count.key);
        }
    }

    private static final class Tally {
        private final Kind kind;
        private final Map<String, Count<Taken>> picks = new HashMap<>();
        private final Map<String, Count<List<Taken>>> combos = new HashMap<>();
        private int games;

        private Tally(Kind kind) {
            this.kind = kind;
        }

        private void add(SeatLoadout seat, List<Taken> taken, double weight) {
            games++;
            for (var part : taken) {
                picks.computeIfAbsent(part.key(), key -> new Count<>(key, part)).add(weight, seat.at(), part.count());
            }

            var whole = whole(kind, taken);
            if (whole != null) {
                String key = whole.stream().map(part -> part.key() + "x" + part.count())
                        .collect(Collectors.joining("|"));
                combos.computeIfAbsent(key, ignored -> new Count<>(key, whole)).add(weight, seat.at(), null);
            }
        }

        private Part part(Basis basis, List<UUID> heroes) {
            var ranked = picks.values().stream().sorted(Count.mostTakenFirst()).limit(kind.kept)
                    .map(count -> count.sample.pick(count.games, count.usualCount())).toList();
            var sets = combos.values().stream().sorted(Count.mostTakenFirst()).limit(COMBOS)
                    .map(count -> new Combo(count.sample.stream().map(part -> part.pick(count.games, part.count()))
                            .toList(), count.games))
                    .toList();
            return new Part(basis, games, heroes, ranked, sets);
        }
    }
}
