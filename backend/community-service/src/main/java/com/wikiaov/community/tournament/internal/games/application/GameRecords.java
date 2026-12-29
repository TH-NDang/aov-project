package com.wikiaov.community.tournament.internal.games.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.application.TournamentViews.RecordingDue;
import com.wikiaov.community.tournament.internal.application.TournamentViews.TournamentRecording;
import com.wikiaov.community.tournament.internal.application.TournamentViews.View;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Action;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Impact;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.State;
import com.wikiaov.community.tournament.internal.archive.application.RegistryArchivePolicy;
import com.wikiaov.community.tournament.internal.archive.domain.RecordState;
import com.wikiaov.community.tournament.internal.archive.domain.RegistryKind;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.BuildRole;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Catalog;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Game;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Player;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.PublishedGame;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Reference;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Selection;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.games.domain.GameRules;
import com.wikiaov.community.tournament.internal.games.domain.MatchPlay;
import com.wikiaov.community.tournament.internal.games.domain.PublicationAction;
import com.wikiaov.community.tournament.internal.games.domain.SeriesPickRule;
import com.wikiaov.community.tournament.internal.games.persistence.GameRecord;
import com.wikiaov.community.tournament.internal.games.persistence.GameRepository;
import com.wikiaov.community.tournament.internal.games.persistence.PublicationRecord;
import com.wikiaov.community.tournament.internal.games.persistence.PublicationRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.PlayerRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.SeriesRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TournamentRepository;
import com.wikiaov.community.tournament.internal.roster.persistence.RosterRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/** Runs inside the transaction of the facade that calls it. */
@Service
public class GameRecords {
    private final RegistryArchivePolicy archives;
    private final GameRepository games;
    private final TeamRepository teams;
    private final PlayerRepository players;
    private final SeriesRepository series;
    private final TournamentRepository tournaments;
    private final PublicationRepository publications;
    private final RosterRepository rosters;

    public GameRecords(GameRepository games, TeamRepository teams, PlayerRepository players, SeriesRepository series,
            TournamentRepository tournaments, PublicationRepository publications, RosterRepository rosters,
            RegistryArchivePolicy archives) {
        this.archives = archives;
        this.games = games;
        this.teams = teams;
        this.players = players;
        this.series = series;
        this.tournaments = tournaments;
        this.publications = publications;
        this.rosters = rosters;
    }

    public PageSlice<View<Game>> list(UUID seriesId, UUID tournamentId, RecordState state, Pageable page) {
        var ordered = PageRequest.of(page.getPageNumber(), page.getPageSize(),
                Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.asc("id")));

        return PageSlice.from(games.search(seriesId, tournamentId, state.name(), ordered).map(this::view));
    }

    /** How much of each tournament's games is recorded. */
    public List<TournamentRecording> recording() {
        return games.recording().stream()
                .map(row -> new TournamentRecording(row.getTournamentId(), row.getGames(), row.getMissing(),
                        row.getPublished(), row.getChanged(), row.getResult(), row.getPicks(), row.getPlayers(),
                        row.getMvp(), row.getSpells(), row.getEnchantments(), row.getArcana(), row.getItems(),
                        new RecordingDue(row.getDueResult(), row.getDuePicks(), row.getDuePlayers(), row.getDueMvp(),
                                row.getDueSpells(), row.getDueEnchantments(), row.getDueArcana(),
                                row.getDueItems())))
                .toList();
    }

    public View<Game> get(UUID id) {
        return view(games.findById(id).orElseThrow(TournamentErrors::missing));
    }

    public View<Game> create(Game content, String actor) {
        archives.lockWrites();
        validateDraft(null, content);
        var row = games.saveAndFlush(new GameRecord(UUID.randomUUID(), content, actor));
        return view(row);
    }

    public View<Game> update(UUID id, Long version, Game content, String actor) {
        archives.lockWrites();
        validateDraft(id, content);
        var row = games.findById(id).orElseThrow(TournamentErrors::missing);
        RegistryArchivePolicy.requireActive(row);
        TournamentErrors.version(row.getVersion(), version);

        row.setContent(content, actor);
        games.flush();
        return view(row);
    }

    public View<Game> publish(UUID id, Long version, Catalog catalog, String actor) {
        archives.lockWrites();
        var row = games.findById(id).orElseThrow(TournamentErrors::missing);
        RegistryArchivePolicy.requireActive(row);
        TournamentErrors.version(row.getVersion(), version);
        var content = row.getContent();
        archives.validateParents(content);
        var missing = new ArrayList<>(GameRules.violations(content, true, catalog));
        var match = content.seriesId() == null ? null : series.findById(content.seriesId()).orElse(null);
        if (match == null) {
            missing.add("seriesId.notFound");
        }
        // A match being played shows its draft turn by turn: the heroes still to be picked hold nothing back.
        var open = match != null && !content.draft().turns().isEmpty()
                && MatchPlay.inPlay(match.getContent(), Instant.now())
                        ? missing.stream().filter(GameRules::openPick).toList()
                        : List.<String>of();
        missing.removeAll(open);
        if (match != null && content.number() != null && content.number() > match.getContent().bestOf()) {
            missing.add("number.exceedsBestOf");
        }
        var teamCopies = new LinkedHashMap<UUID, Team>();
        var playerCopies = new LinkedHashMap<UUID, Player>();
        for (var side : content.sides()) {
            if (side.teamId() != null) {
                teams.findById(side.teamId()).ifPresentOrElse(team -> teamCopies.put(team.getId(), team.getContent()),
                        () -> missing.add("sides.teamId.notFound"));
            }
            for (var participant : side.participants()) {
                if (participant.playerId() != null) {
                    players.findById(participant.playerId()).ifPresentOrElse(
                            player -> playerCopies.put(player.getId(), player.getContent()),
                            () -> missing.add("sides.participants.playerId.notFound"));
                }
            }
        }
        if (content.mvpPlayerId() != null && !playerCopies.containsKey(content.mvpPlayerId())) {
            players.findById(content.mvpPlayerId()).ifPresentOrElse(
                    player -> playerCopies.put(player.getId(), player.getContent()),
                    () -> missing.add("mvpPlayerId.notFound"));
        }
        if (match != null && !new HashSet<>(teamCopies.keySet())
                .equals(Set.of(match.getContent().teamAId(), match.getContent().teamBId()))) {
            missing.add("sides.teams.matchSeries");
        }
        if (!missing.isEmpty()) {
            throw new PublicationIncomplete(missing);
        }
        var tournament = tournaments.findById(match.getContent().tournamentId()).orElseThrow(TournamentErrors::missing);

        var resolved = catalog.resolvedContext();
        var frozen = new Game(content.seriesId(), content.number(), content.region(), content.locale(),
                resolved.seasonId(), resolved.patchVariantId(), content.startedAt(), content.durationSeconds(),
                content.winner(), content.sourceUrl(), content.sourceTimestampSeconds(), content.note(),
                content.sides(), content.includeUnscoped(), content.timeline(), content.draft(), content.mvpPlayerId(),
                content.otherVideos(), content.sourceCorrections(), content.blindPick());
        var snapshot = new PublishedGame(id, Instant.now(), frozen, Map.copyOf(teamCopies), Map.copyOf(playerCopies),
                usedCatalog(content, catalog), match.getContent(), tournament.getContent(), resolved, !open.isEmpty(),
                shownNames(match.getContent().tournamentId(), content));
        row.publish(snapshot, actor);
        publications.save(new PublicationRecord(UUID.randomUUID(), id, snapshot, actor));
        games.flush();
        return view(row);
    }

    /** The names the game's players went by in the tournament, from the roster line of the team they sat for. */
    private Map<UUID, String> shownNames(UUID tournamentId, Game content) {
        var seated = new HashSet<String>();
        for (var side : content.sides()) {
            for (var participant : side.participants()) {
                if (side.teamId() != null && participant.playerId() != null) {
                    seated.add(side.teamId() + "/" + participant.playerId());
                }
            }
        }

        var shown = new LinkedHashMap<UUID, String>();
        for (var row : rosters.search(tournamentId, null, null, "ACTIVE", Pageable.unpaged())) {
            var line = row.getContent();
            if (line.shownName() != null && seated.contains(line.teamId() + "/" + line.playerId())) {
                shown.put(line.playerId(), line.shownName());
            }
        }
        return shown;
    }

    public View<Game> withdraw(UUID id, Long version, String actor) {
        archives.lockWrites();
        var row = games.findById(id).orElseThrow(TournamentErrors::missing);
        RegistryArchivePolicy.requireActive(row);
        TournamentErrors.version(row.getVersion(), version);
        if (row.getPublishedSnapshot() != null) {
            publications.save(
                    new PublicationRecord(UUID.randomUUID(), id, row.getPublishedSnapshot(), actor,
                            PublicationAction.WITHDRAWAL));
        }
        row.withdraw(actor);
        games.flush();
        return view(row);
    }

    private void validateDraft(UUID id, Game content) {
        var violations = GameRules.violations(content, false, null);
        if (!violations.isEmpty()) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_INVALID_CONTENT, "Invalid game observations.",
                    Map.of("missingFields", violations));
        }
        var match = content.seriesId() == null ? null : series.findById(content.seriesId()).orElse(null);
        if (content.seriesId() != null && match == null) {
            throw TournamentErrors.invalid("Choose an existing series.");
        }
        if (content.region() != null && !content.region().matches("[A-Z]{2,16}")) {
            throw TournamentErrors.invalid("Invalid market code.");
        }
        archives.validateParents(content);
        if (match != null) {
            var others = games.search(content.seriesId(), null, RecordState.ACTIVE.name(), Pageable.unpaged()).stream()
                    .filter(row -> !row.getId().equals(id)).map(GameRecord::getContent).toList();
            var reused = match.getContent().repeatPicksAllowed()
                    ? List.<String>of()
                    : SeriesPickRule.violations(content, match.getContent().bestOf(), others);
            if (!reused.isEmpty()) {
                throw new ApiException(TournamentErrorCode.TOURNAMENT_INVALID_CONTENT,
                        "A team picked a hero it already played earlier in this series.",
                        Map.of("missingFields", reused));
            }
        }
    }

    private View<Game> view(GameRecord row) {
        return new View<>(row.getId(), row.getVersion(), row.getCreatedAt(), row.getUpdatedAt(), row.getContent(),
                GameRules.violations(row.getContent(), true, null), row.getPublishedAt(), row.getDeletedAt());
    }

    private static Catalog usedCatalog(Game content, Catalog catalog) {
        var heroIds = new HashSet<UUID>();
        var spellIds = new HashSet<UUID>();
        var arcanaIds = new HashSet<UUID>();
        var enchantmentIds = new HashSet<UUID>();
        var itemIds = new HashSet<UUID>();
        for (var side : content.sides()) {
            side.bans().forEach(value -> add(heroIds, value));
            for (var participant : side.participants()) {
                add(heroIds, participant.hero());
                add(spellIds, participant.spell());
                participant.arcana().entries().forEach(value -> add(arcanaIds, value.selection()));
                participant.enchantments().entries().forEach(value -> add(enchantmentIds, value.selection()));
                participant.equipmentSnapshots()
                        .forEach(value -> value.slots().forEach(slot -> add(itemIds, slot.item())));
                participant.equipmentEvents().forEach(value -> {
                    add(itemIds, value.item());
                    add(itemIds, value.replacedItem());
                });
                participant.build().forEach(value -> {
                    add(itemIds, value.item());
                    value.from().forEach(part -> add(itemIds, part));
                    value.replaces().forEach(gone -> add(itemIds, gone));
                });
            }
        }
        // A hero only the source names is still named to the reader.
        content.sourceCorrections().forEach(correction -> {
            add(heroIds, correction.written());
            add(heroIds, correction.correct());
        });
        return new Catalog(used(catalog.heroes(), heroIds), used(catalog.items(), itemIds),
                used(catalog.arcana(), arcanaIds), used(catalog.enchantments(), enchantmentIds),
                used(catalog.spells(), spellIds), catalog.resolvedContext());
    }

    private static void add(Set<UUID> ids, Selection selection) {
        if (selection != null && selection.id() != null) {
            ids.add(selection.id());
        }
    }

    /**
     * The entries a snapshot needs; what an item is made of helps while recording and is no part of a game. Whether an
     * item has an active effect is kept, since a reader marks such an item, and so is how an emblem shows in a game and
     * what stats an arcana gives, by which a reader sets arcana that look alike together and adds up an arcana page.
     */
    private static List<Reference> used(List<Reference> references, Set<UUID> ids) {
        return references.stream().filter(reference -> ids.contains(reference.id()))
                .map(found -> new Reference(found.id(), found.code(), found.name(), found.iconUrl(), found.tier(),
                        found.color(), found.branchCode(), found.revisionId(), null, found.active(),
                        found.activation(), null, found.statKeys(), found.formOf(), found.stats(),
                        found.removedInPatch()))
                .toList();
    }

    /**
     * The role a new step of a build of the hero starts with, by item: the one last recorded for the hero, otherwise the
     * one last recorded for any hero. Items nobody recorded are absent and start as part of the build.
     */
    public Map<UUID, BuildRole> buildRoles(UUID heroId) {
        var roles = new LinkedHashMap<UUID, BuildRole>();
        for (var row : games.buildRoles(heroId.toString())) {
            roles.put(UUID.fromString(row[0].toString()), BuildRole.valueOf(row[1].toString()));
        }
        return roles;
    }

    public Impact deletionImpact(UUID id) {
        var row = games.findById(id).orElseThrow(TournamentErrors::missing);
        return archives.impact(RegistryKind.GAME, row);
    }

    public State lifecycle(UUID id, Long version, Action action, String actor) {
        archives.lockWrites();
        var row = games.findById(id).orElseThrow(TournamentErrors::missing);
        archives.mutate(RegistryKind.GAME, row, row.getContent(), version, action, actor);
        games.flush();
        return RegistryArchivePolicy.state(row);
    }
}
