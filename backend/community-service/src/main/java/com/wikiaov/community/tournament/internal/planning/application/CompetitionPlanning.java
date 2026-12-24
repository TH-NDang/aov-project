package com.wikiaov.community.tournament.internal.planning.application;

import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.archive.application.RegistryArchivePolicy;
import com.wikiaov.community.tournament.internal.domain.SourceUrls;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.planning.domain.BracketTemplates;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionRules;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionSnapshot;
import com.wikiaov.community.tournament.internal.planning.domain.PlanRevisionAction;
import com.wikiaov.community.tournament.internal.planning.domain.QualificationLinks;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRecord;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.planning.persistence.PlanRevision;
import com.wikiaov.community.tournament.internal.planning.persistence.PlanRevisionRepository;
import com.wikiaov.community.tournament.internal.registry.application.SeriesRegistry;
import com.wikiaov.community.tournament.internal.tiers.application.TierAssessments;
import com.wikiaov.community.tournament.internal.tiers.application.TierAssessments.Assessment;
import java.time.DateTimeException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
public class CompetitionPlanning {
    /**
     * A competition as a page reads it. {@code qualification} ties it to the competitions its teams came from and to
     * those that take teams from its places, and {@code tierAssessment} says what its tier comes from, once it is
     * worked out; only the read of one competition carries them.
     */
    public record View(
            UUID id,
            long version,
            Instant publishedAt,
            CompetitionSnapshot content,
            @Nullable QualificationLinks qualification,
            @Nullable Assessment tierAssessment
    ) {
        public View(UUID id, long version, Instant publishedAt, CompetitionSnapshot content) {
            this(id, version, publishedAt, content, null, null);
        }
    }

    /**
     * How a bracket is drawn: how many seeds it holds (null: every entrant of the stage, or the six of the AOG
     * playoffs), whether the losing semifinalists play for third place, and the seed that seed one chose to meet in
     * the AOG playoffs.
     */
    public record BracketOptions(
            @Nullable Integer teams,
            boolean thirdPlace,
            int opponent
    ) {
    }

    /** One entry of a plan's history, without the plan itself. */
    public record Revision(
            UUID id,
            PlanRevisionAction action,
            Instant createdAt,
            int entrants,
            int stages,
            int matches
    ) {
    }

    /**
     * What a list of published competitions is narrowed to; a null id leaves its filter out. {@code mainEventId} keeps
     * that event and its parts: its wildcard, qualifiers and show matches.
     */
    public record PublishedFilter(
            @Nullable UUID teamId,
            @Nullable UUID playerId,
            @Nullable UUID personPageId,
            @Nullable UUID organizerPageId,
            @Nullable UUID circuitPageId,
            @Nullable UUID mainEventId
    ) {
    }

    public record Summary(
            UUID id,
            int entrants,
            int matches,
            Instant publishedAt,
            Tournament tournament
    ) {
    }

    /** A plan as the list of every tournament needs it: its size, its circuit and whether readers see it. */
    public record IndexEntry(
            UUID id,
            int entrants,
            int matches,
            @Nullable Instant publishedAt,
            @Nullable String circuit,
            @Nullable UUID circuitPageId
    ) {
    }

    /** How much of a published competition a list carries. */
    public enum Detail {
        /** Everything, as the competition's own page reads it. */
        FULL,
        /** Without series, rosters, players and people. */
        LIST
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PageSlice<Summary> summaries(int page, int size, UUID organizerPageId, UUID circuitPageId) {
        var rows = plans.summaries(organizerPageId == null ? "" : organizerPageId.toString(),
                circuitPageId == null ? "" : circuitPageId.toString(),
                PageRequest.of(page, size));
        var details = inputs.tournamentDetails(rows.stream().map(CompetitionPlanRecord::getId).toList());
        return PageSlice.from(rows.map(row -> new Summary(row.getId(), row.getContent().entrants().size(),
                row.getContent().matches().size(), row.getPublishedAt(), details.get(row.getId()))));
    }

    private final CompetitionPlanRepository plans;
    private final PlanRevisionRepository revisions;
    private final CompetitionInputs inputs;
    private final CompetitionQualifications qualifications;
    private final SeriesRegistry series;
    private final RegistryArchivePolicy archives;
    private final TierAssessments tiers;
    private final JsonMapper json;

    public CompetitionPlanning(CompetitionPlanRepository plans, PlanRevisionRepository revisions,
            CompetitionInputs inputs, CompetitionQualifications qualifications, SeriesRegistry series,
            RegistryArchivePolicy archives, TierAssessments tiers, JsonMapper json) {
        this.plans = plans;
        this.revisions = revisions;
        this.inputs = inputs;
        this.qualifications = qualifications;
        this.series = series;
        this.archives = archives;
        this.tiers = tiers;
        this.json = json;
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public List<IndexEntry> index() {
        return plans.index().stream().map(row -> new IndexEntry(row.getId(), row.getEntrants(), row.getMatches(),
                row.getPublishedAt(), row.getCircuit(), row.getCircuitPageId())).toList();
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public View read(UUID id) {
        var row = plans.findById(id).orElse(null);
        if (row == null) {
            var empty = CompetitionPlan.empty();
            return new View(id, 0, null, inputs.snapshot(id, empty), qualifications.of(id, empty, false),
                    tiers.of(id).orElse(null));
        }

        return view(row);
    }

    @Transactional(readOnly = true)
    public View published(UUID id) {
        var row = plans.findById(id).filter(value -> value.getPublishedAt() != null)
                .orElseThrow(TournamentErrors::missing);
        var snapshot = row.getPublishedSnapshot();
        return new View(id, 0, row.getPublishedAt(), inputs.described(List.of(snapshot)).getFirst(),
                qualifications.of(id, snapshot.plan(), true), tiers.of(id).orElse(null));
    }

    @Transactional(readOnly = true)
    public PageSlice<View> published(PublishedFilter filter, Detail detail, int page, int size) {
        var team = text(filter.teamId());
        var player = text(filter.playerId());
        var person = text(filter.personPageId());
        var organizer = text(filter.organizerPageId());
        var circuit = text(filter.circuitPageId());
        var mainEvent = text(filter.mainEventId());
        var slice = PageRequest.of(page, size);

        if (detail == Detail.LIST) {
            return PageSlice.from(described(plans.listed(team, player, person, organizer, circuit, mainEvent, slice)
                    .map(row -> new View(row.getId(), 0, row.getPublishedAt(),
                            json.readValue(row.getSnapshot(), CompetitionSnapshot.class)))));
        }

        return PageSlice.from(described(plans.published(team, player, person, organizer, circuit, mainEvent, slice)
                .map(row -> new View(row.getId(), 0, row.getPublishedAt(), row.getPublishedSnapshot()))));
    }

    private Page<View> described(Page<View> views) {
        var contents = inputs.described(views.getContent().stream().map(View::content).toList());
        var described = new ArrayList<View>(contents.size());
        for (int i = 0; i < contents.size(); i++) {
            var view = views.getContent().get(i);
            described.add(new View(view.id(), view.version(), view.publishedAt(), contents.get(i)));
        }

        return new PageImpl<>(described, views.getPageable(), views.getTotalElements());
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PageSlice<Revision> revisions(UUID id, int page, int size) {
        return PageSlice.from(revisions.history(id, PageRequest.of(page, size)).map(row -> new Revision(row.getId(),
                PlanRevisionAction.valueOf(row.getAction()), row.getCreatedAt(), row.getEntrants(), row.getStages(),
                row.getMatches())));
    }

    /** The plan as one revision of its history holds it, to look at or to start the draft from again. */
    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public CompetitionPlan revision(UUID id, UUID revisionId) {
        return revisions.findById(revisionId).filter(row -> row.getTournamentId().equals(id))
                .map(row -> row.getContent().plan()).orElseThrow(TournamentErrors::missing);
    }

    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    @Transactional
    public View save(UUID id, Long version, CompetitionPlan content) {
        var actor = CommunityActor.require();
        archives.lockWrites();
        validate(content);
        qualifications.requireSources(id, content);
        var row = plans.lock(id).orElseGet(() -> new CompetitionPlanRecord(id));
        TournamentErrors.version(row.getVersion(), version);
        var snapshot = inputs.snapshot(id, content);
        consistent(snapshot);
        for (var match : content.matches()) {
            if (match.seriesId() == null) {
                continue;
            }
            var current = series.get(match.seriesId());
            var value = current.content();
            if (!Objects.equals(value.scheduledAt(), match.scheduledAt())
                    || !Objects.equals(value.name(), match.label())
                    || !Objects.equals(value.title(), match.title())
                    || !Objects.equals(value.stage(), match.stageCode())) {
                series.update(current.id(), current.version(),
                        value.planned(match.label(), match.stageCode(), match.scheduledAt(), match.title()),
                        actor.key());
            }
        }
        if (row.getContent() != null) {
            var retained = content.matches().stream().map(CompetitionPlan.Match::seriesId).filter(Objects::nonNull)
                    .toList();
            if (row.getContent().matches().stream()
                    .anyMatch(match -> match.seriesId() != null && !retained.contains(match.seriesId()))) {
                throw TournamentErrors.invalid("Linked matches cannot be removed from the competition plan.");
            }
        }
        row.save(snapshot.plan(), actor.key());
        plans.saveAndFlush(row);
        revisions.save(
                new PlanRevision(id, inputs.snapshot(id, row.getContent()), PlanRevisionAction.SAVE, actor.key()));
        return view(row);
    }

    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    @Transactional
    public View materialize(UUID id, Long version) {
        var actor = CommunityActor.require();
        archives.lockWrites();
        var row = locked(id, version);
        var snapshot = inputs.snapshot(id, row.getContent());
        consistent(snapshot);
        var matches = new ArrayList<CompetitionPlan.Match>();
        for (int i = 0; i < row.getContent().matches().size(); i++) {
            var match = row.getContent().matches().get(i);
            var resolved = snapshot.resolved().get(i);
            if (match.seriesId() == null && resolved.teamAId() != null && resolved.teamBId() != null) {
                var created = series.create(new Series("match-" + UUID.randomUUID(), id, match.label(),
                        match.stageCode(), resolved.teamAId(), resolved.teamBId(), match.bestOf(), match.scheduledAt(),
                        row.getContent().sourceUrl(), "", null,
                        row.getContent().repeatPicksAllowed(match.stageCode()), match.title()), actor.key());
                match = match.linked(created.id());
            }
            matches.add(match);
        }
        row.save(row.getContent().schedule(matches), actor.key());
        plans.flush();
        revisions.save(new PlanRevision(id, inputs.snapshot(id, row.getContent()), PlanRevisionAction.MATERIALIZE,
                actor.key()));
        return view(row);
    }

    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    @Transactional
    public View publish(UUID id, Long version) {
        var actor = CommunityActor.require();
        archives.lockWrites();
        var row = locked(id, version);
        var snapshot = inputs.snapshot(id, row.getContent(), true);
        consistent(snapshot);
        if (row.getContent().entrants().size() < 2 || row.getContent().stages().isEmpty()
                || row.getContent().sourceUrl() == null || row.getContent().sourceUrl().isBlank()) {
            throw TournamentErrors.invalid("Publication requires entrants, stages and a source URL.");
        }

        row.publish(snapshot, actor.key());
        plans.flush();
        revisions.save(new PlanRevision(id, snapshot, PlanRevisionAction.PUBLISH, actor.key()));
        return view(row);
    }

    /** Takes the plan out of public view; the withdrawal is kept in the plan history. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    @Transactional
    public View withdraw(UUID id, Long version) {
        var actor = CommunityActor.require();
        archives.lockWrites();
        var row = locked(id, version);
        var snapshot = inputs.snapshot(id, row.getContent(), false);
        consistent(snapshot);

        row.publish(null, actor.key());
        plans.flush();
        revisions.save(new PlanRevision(id, snapshot, PlanRevisionAction.WITHDRAW, actor.key()));
        return view(row);
    }

    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public List<CompetitionPlan.Match> preview(CompetitionPlan content, String stageCode, BracketOptions options) {
        validate(content);
        var stage = content.stages().stream().filter(value -> value.code().equals(stageCode)).findFirst()
                .orElseThrow(() -> TournamentErrors.invalid("Unknown stage."));
        try {
            return switch (stage.format()) {
                case "ROUND_ROBIN" -> CompetitionRules.roundRobin(stage, content.entrants());
                case "SINGLE_ELIMINATION" -> BracketTemplates.singleElimination(stage,
                        seeds(content, stage, options.teams()), options.thirdPlace());
                case "DOUBLE_ELIMINATION" -> {
                    int teams = options.teams() == null ? CompetitionRules.AOG_PLAYOFF_TEAMS : options.teams();
                    int seeds = seeds(content, stage, teams);
                    yield teams == CompetitionRules.AOG_PLAYOFF_TEAMS
                            ? CompetitionRules.aogPlayoffs(stage, options.opponent())
                            : BracketTemplates.doubleElimination(stage, seeds);
                }
                default -> throw TournamentErrors.invalid("This format uses manual fixtures.");
            };
        } catch (IllegalArgumentException error) {
            throw TournamentErrors.invalid(error.getMessage());
        }
    }

    /** How many seeds a bracket is drawn for: the number asked for, at most one seed per entrant of the stage. */
    private static int seeds(CompetitionPlan content, CompetitionPlan.Stage stage, @Nullable Integer asked) {
        int playing = content.playing(stage).size();
        int seeds = asked == null ? playing : asked;
        if (seeds > playing) {
            throw TournamentErrors.invalid("A bracket cannot have more seeds than the stage has entrants.");
        }
        return seeds;
    }

    private static String text(@Nullable UUID id) {
        return id == null ? "" : id.toString();
    }

    private CompetitionPlanRecord locked(UUID id, Long version) {
        var row = plans.lock(id).orElseThrow(TournamentErrors::missing);
        TournamentErrors.version(row.getVersion(), version);
        return row;
    }

    private View view(CompetitionPlanRecord row) {
        return new View(row.getId(), row.getVersion(), row.getPublishedAt(),
                inputs.snapshot(row.getId(), row.getContent()),
                qualifications.of(row.getId(), row.getContent(), false), tiers.of(row.getId()).orElse(null));
    }

    private static void consistent(CompetitionSnapshot snapshot) {
        if (snapshot.resolved().stream().anyMatch(match -> !match.consistent())) {
            throw TournamentErrors.invalid(
                    "A linked match no longer agrees with its participant slots or best-of. Review downstream results first.");
        }
    }

    private static void validate(CompetitionPlan plan) {
        try {
            CompetitionRules.validate(plan);
        } catch (IllegalArgumentException | DateTimeException error) {
            throw TournamentErrors.invalid(error.getMessage());
        }
        if (!SourceUrls.valid(plan.sourceUrl())
                || plan.stages().stream().anyMatch(stage -> !SourceUrls.valid(stage.sourceUrl())
                        || stage.patches().stream().anyMatch(line -> !SourceUrls.valid(line.sourceUrl())))) {
            throw TournamentErrors.invalid("Source URLs must be absolute HTTP or HTTPS URLs without credentials.");
        }
    }
}
