package com.wikiaov.community.tournament.internal.planning.domain;

import com.wikiaov.community.tournament.CompetitionPeople.Person;
import com.wikiaov.community.tournament.CompetitiveRegion;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.CrewMember;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Division;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Lane;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.RosterMembership;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.RosterStatus;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.StaffRole;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * Who plays competitions these days: the teams of the competitions given, each with the people it registered last, and
 * the voices of their broadcasts. A team stands once, as the newest competition names it, the latest seen first.
 */
public record CompetitionScene(
        List<PlayingTeam> teams,
        List<Voice> voices
) {
    /** A published competition the scene is read from. */
    public record Source(
            UUID id,
            CompetitionSnapshot content
    ) {
    }

    /**
     * {@code competitionId} is the newest competition the team entered and {@code place} its line in that one's final
     * table, such as "5-6". Its {@code players} and {@code staff} are those of {@code rosterOf}, the newest one that
     * lists them, which may be an earlier one; absent while none does.
     */
    public record PlayingTeam(
            UUID id,
            String name,
            @Nullable String shortName,
            @Nullable String country,
            @Nullable CompetitiveRegion region,
            @Nullable Division division,
            @Nullable String logoUrl,
            @Nullable String logoDarkUrl,
            UUID competitionId,
            @Nullable String place,
            @Nullable UUID rosterOf,
            List<Member> players,
            List<Coach> staff
    ) {
    }

    public record Member(
            UUID id,
            String name,
            @Nullable Lane lane,
            RosterStatus status,
            boolean captain
    ) {
    }

    /** A member of a team's staff; {@code title} is the wording an editor gave their role. */
    public record Coach(
            UUID id,
            String name,
            StaffRole role,
            @Nullable String title
    ) {
    }

    /**
     * Someone readers hear or see on the broadcasts, with what they do there, and the newest competition they did.
     * {@code region} is that of the newest one of a region's own circuit, since an international event says nothing of
     * where its voices are from, whatever country hosts it; absent while they did none.
     */
    public record Voice(
            UUID id,
            String name,
            @Nullable CompetitiveRegion region,
            List<String> roles,
            UUID competitionId
    ) {
    }

    public static CompetitionScene of(Collection<Source> sources) {
        var newest = sources.stream()
                .sorted(Comparator.comparing((Source source) -> started(source.content().tournament()),
                        Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(Source::id))
                .toList();

        return new CompetitionScene(teams(newest), voices(newest));
    }

    private static @Nullable LocalDate started(Tournament tournament) {
        return tournament.startsOn() == null ? tournament.endsOn() : tournament.startsOn();
    }

    private static List<PlayingTeam> teams(List<Source> newest) {
        var seen = new LinkedHashSet<UUID>();
        newest.forEach(source -> source.content().plan().entrants().stream().filter(CompetitionPlan.Entry::plays)
                .forEach(entry -> seen.add(entry.teamId())));

        return seen.stream().map(id -> team(id, newest)).filter(Objects::nonNull).toList();
    }

    private static @Nullable PlayingTeam team(UUID id, List<Source> newest) {
        var played = newest.stream().filter(source -> source.content().teams().containsKey(id)).toList();
        if (played.isEmpty()) {
            return null;
        }
        var last = played.getFirst();
        var team = last.content().teams().get(id);
        var listed = played.stream().filter(source -> !players(source.content(), id).isEmpty()).findFirst()
                .orElse(null);

        return new PlayingTeam(id, team.name(), team.shortName(), team.country(),
                team.region() == null ? CompetitiveRegion.ofCountry(team.country()) : team.region(), team.division(),
                team.logoUrl(), team.logoDarkUrl(), last.id(), place(last.content().tournament(), id, team),
                listed == null ? null : listed.id(), listed == null ? List.of() : players(listed.content(), id),
                listed == null ? List.of() : staff(listed.content(), id));
    }

    private static @Nullable String place(Tournament tournament, UUID id, Team team) {
        return tournament.placements().stream()
                .filter(line -> line.teamId() == null ? team.name().equals(line.teamName()) : id.equals(line.teamId()))
                .map(line -> line.place() == null ? null : line.place().strip()).filter(Objects::nonNull).findFirst()
                .orElse(null);
    }

    /** Those still in the team at that competition, starters first, lane by lane. */
    private static List<Member> players(CompetitionSnapshot content, UUID teamId) {
        return content.rosters().stream()
                .filter(line -> teamId.equals(line.teamId()) && line.status() != RosterStatus.INACTIVE
                        && content.players().containsKey(line.playerId()))
                .sorted(Comparator.comparing(RosterMembership::status)
                        .thenComparing(RosterMembership::lane, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(line -> new Member(line.playerId(), content.players().get(line.playerId()).nickname(),
                        line.lane(), line.status(), Boolean.TRUE.equals(line.captain())))
                .toList();
    }

    private static List<Coach> staff(CompetitionSnapshot content, UUID teamId) {
        var staff = new ArrayList<Coach>();
        for (var line : content.tournament().staff()) {
            var person = teamId.equals(line.teamId()) ? content.people().get(line.pageId()) : null;
            if (person != null) {
                staff.add(new Coach(person.id(), person.name(), line.role(), line.title()));
            }
        }

        return staff;
    }

    private static List<Voice> voices(List<Source> newest) {
        var people = new LinkedHashMap<UUID, Person>();
        var roles = new LinkedHashMap<UUID, LinkedHashSet<String>>();
        var competitions = new LinkedHashMap<UUID, UUID>();
        var regions = new HashMap<UUID, CompetitiveRegion>();
        for (var source : newest) {
            var circuit = source.content().circuit();
            var region = circuit == null ? null : circuit.region();
            crew(source.content()).forEach(member -> {
                var person = source.content().people().get(member.pageId());
                if (person == null || member.role() == null) {
                    return;
                }
                people.putIfAbsent(person.id(), person);
                competitions.putIfAbsent(person.id(), source.id());
                if (region != null) {
                    regions.putIfAbsent(person.id(), region);
                }
                roles.computeIfAbsent(person.id(), id -> new LinkedHashSet<>()).add(member.role().name());
            });
        }

        return people.values().stream().map(person -> new Voice(person.id(), person.name(),
                regions.get(person.id()), List.copyOf(roles.get(person.id())), competitions.get(person.id()))).toList();
    }

    private static Stream<CrewMember> crew(CompetitionSnapshot content) {
        return Stream.concat(content.tournament().broadcast().stream(),
                content.series().values().stream().flatMap(series -> series.broadcast().stream()));
    }
}
