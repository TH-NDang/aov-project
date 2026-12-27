package com.wikiaov.community.tournament.internal.broadcasts.application;

import com.wikiaov.community.tournament.BroadcastChannels;
import com.wikiaov.community.tournament.BroadcastChannels.Broadcast;
import com.wikiaov.community.tournament.BroadcastChannels.State;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.archive.application.RegistryArchivePolicy;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Placement;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastPlanner.Sighting;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastReading;
import com.wikiaov.community.tournament.internal.broadcasts.domain.BroadcastText;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport.ChannelRead;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport.Event;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport.EventKind;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport.Pending;
import com.wikiaov.community.tournament.internal.broadcasts.domain.FollowReport.PendingReason;
import com.wikiaov.community.tournament.internal.broadcasts.domain.TeamNames;
import com.wikiaov.community.tournament.internal.broadcasts.domain.VideoChoice;
import com.wikiaov.community.tournament.internal.broadcasts.persistence.BroadcastFollowRecord;
import com.wikiaov.community.tournament.internal.broadcasts.persistence.BroadcastFollowRepository;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Series;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Tournament;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import com.wikiaov.community.tournament.internal.planning.application.CompetitionInputs;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionPlan;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionResults;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionRules;
import com.wikiaov.community.tournament.internal.planning.domain.CompetitionSnapshot;
import com.wikiaov.community.tournament.internal.planning.domain.PlanRevisionAction;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRecord;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.planning.persistence.PlanRevision;
import com.wikiaov.community.tournament.internal.planning.persistence.PlanRevisionRepository;
import com.wikiaov.community.tournament.internal.registry.application.SeriesRegistry;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TournamentRepository;
import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.locks.ReentrantLock;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Keeps running tournaments up to date from the channels that broadcast them (ADR-049, spec 04 section on running
 * tournaments). Each run reads the uploads of the tournament's channels and of the preferred channels, puts the pairings
 * and hours they show into the open matches of the draft, opens those matches for results and gives them their videos.
 * It fills only what is empty. When the draft held nothing unpublished before, the changes are published at once;
 * otherwise they wait in the draft for the person editing it. YouTube is never called inside a transaction.
 */
public class BroadcastUpdates {
    /** Who the plan's history and the records name for these changes. */
    public static final String ACTOR = "system:tournament-updates";
    private static final int MAX_TAGS = 10;
    private static final int MAX_TAG = 80;
    private static final Logger LOG = LoggerFactory.getLogger(BroadcastUpdates.class);

    private final BroadcastChannels channels;
    private final BroadcastFollowRepository follows;
    private final CompetitionPlanRepository plans;
    private final PlanRevisionRepository revisions;
    private final TournamentRepository tournaments;
    private final TeamRepository teams;
    private final SeriesRegistry series;
    private final CompetitionInputs inputs;
    private final RegistryArchivePolicy archives;
    private final BroadcastSettings settings;
    private final TransactionTemplate transactions;
    private final Clock clock;
    private final ReentrantLock running = new ReentrantLock();

    BroadcastUpdates(BroadcastChannels channels, BroadcastFollowRepository follows, CompetitionPlanRepository plans,
            PlanRevisionRepository revisions, TournamentRepository tournaments, TeamRepository teams,
            SeriesRegistry series, CompetitionInputs inputs, RegistryArchivePolicy archives,
            BroadcastSettings settings, TransactionTemplate transactions, Clock clock) {
        this.channels = channels;
        this.follows = follows;
        this.plans = plans;
        this.revisions = revisions;
        this.tournaments = tournaments;
        this.teams = teams;
        this.series = series;
        this.inputs = inputs;
        this.archives = archives;
        this.settings = settings;
        this.transactions = transactions;
        this.clock = clock;
    }

    /** What Admin shows of a tournament's following. {@code running}: background runs read it today. */
    public record View(
            UUID tournamentId,
            boolean enabled,
            List<String> tags,
            List<String> defaultTags,
            boolean running,
            boolean available,
            @Nullable Instant checkedAt,
            @Nullable Instant changedAt,
            @Nullable FollowReport report
    ) {
    }

    /** What Admin sets: whether background runs read the tournament, and extra words that name it in titles. */
    public record Settings(
            boolean enabled,
            List<String> tags
    ) {
    }

    @PreAuthorize("hasAuthority('tournament:read')")
    public View view(UUID tournamentId) {
        return transactions.execute(status -> describe(tournamentId));
    }

    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    public View settle(UUID tournamentId, Settings body) {
        if (body == null) {
            throw TournamentErrors.invalid("A body is required.");
        }
        var tags = new LinkedHashSet<String>();
        for (var tag : body.tags() == null ? List.<String>of() : body.tags()) {
            var value = tag == null ? "" : tag.strip();
            if (value.length() > MAX_TAG || BroadcastText.compact(value).length() < 3) {
                throw TournamentErrors.invalid("Each tag holds 3 to " + MAX_TAG + " letters or digits.");
            }
            tags.add(value);
        }
        if (tags.size() > MAX_TAGS) {
            throw TournamentErrors.invalid("At most " + MAX_TAGS + " tags.");
        }
        return transactions.execute(status -> {
            requireTournament(tournamentId);
            var row = follows.findById(tournamentId).orElseGet(() -> new BroadcastFollowRecord(tournamentId));
            row.settle(body.enabled(), List.copyOf(tags), clock.instant());
            follows.save(row);
            return describe(tournamentId);
        });
    }

    /** Reads the tournament now, whatever its days and switch, and writes what it finds. */
    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    public View runNow(UUID tournamentId) {
        transactions.executeWithoutResult(status -> requireTournament(tournamentId));
        if (!channels.available()) {
            throw TournamentErrors.invalid("YouTube cannot be read: the Data API key is not set.");
        }
        running.lock();
        try {
            run(tournamentId, true);
        } finally {
            running.unlock();
        }
        return view(tournamentId);
    }

    /** Reads every tournament played around today; nothing when another run is on or YouTube cannot be read. */
    public int runAll() {
        if (!channels.available() || !running.tryLock()) {
            return 0;
        }
        try {
            var today = LocalDate.now(clock.withZone(settings.preferredZone()));
            var ids = transactions.execute(status -> follows.playedBetween(today.minusDays(settings.daysAfter()),
                    today.plusDays(settings.daysBefore())));
            int changed = 0;
            for (var id : ids == null ? List.<UUID>of() : ids) {
                try {
                    changed += run(id, false) ? 1 : 0;
                } catch (RuntimeException failure) {
                    // One tournament that cannot be read does not stop the others.
                    LOG.warn("Broadcasts of tournament {} were not read: {}", id, failure.getMessage());
                }
            }
            return changed;
        } finally {
            running.unlock();
        }
    }

    /** One reading of one tournament; true when it changed the tournament. */
    boolean run(UUID id, boolean manual) {
        var now = clock.instant();
        var reading = transactions.execute(status -> read(id));
        if (reading == null) {
            return false;
        }

        var channelList = new ArrayList<BroadcastChannels.Channel>();
        var known = new HashSet<String>();
        for (var channel : channels.channels(reading.channelUrls())) {
            if (known.add(channel.id())) {
                channelList.add(channel);
            }
        }
        for (var channel : channels.channels(settings.preferredChannels().stream()
                .map(value -> "https://www.youtube.com/channel/" + value).toList())) {
            if (known.add(channel.id())) {
                channelList.add(channel);
            }
        }

        var since = reading.firstDay().minusDays(settings.daysBefore()).atStartOfDay(reading.zone()).toInstant();
        var reads = new ArrayList<ChannelRead>();
        var sightings = new ArrayList<Sighting>();
        var pending = new ArrayList<Pending>();
        for (var channel : channelList) {
            boolean preferred = settings.preferredChannels().contains(channel.id());
            var uploads = channels.uploads(channel.id(), since,
                    title -> BroadcastText.mentions(title, reading.tags()));
            int named = 0;
            for (var video : uploads.videos()) {
                var read = BroadcastReading.read(upload(video, preferred), reading.tournament(preferred
                        ? settings.preferredZone()
                        : reading.zone()));
                read.unknownNames().forEach(name -> pending
                        .add(new Pending(PendingReason.UNKNOWN_TEAM, null, null, null, name, video.videoId())));
                if (read.sighting().isPresent()) {
                    named++;
                    sightings.add(timed(read.sighting().get(), video));
                }
            }
            var title = uploads.videos().isEmpty() ? channel.title() : uploads.videos().getFirst().channelTitle();
            reads.add(new ChannelRead(channel.id(), title, preferred, named, uploads.complete(), uploads.error()));
        }

        var placed = BroadcastPlanner.place(reading.plan(), reading.resolved(), reading.zone(), sightings);
        placed.notes().forEach(note -> pending.add(new Pending(note.reason() == BroadcastPlanner.Reason.WAITS_FOR_RESULT
                ? PendingReason.WAITS_FOR_RESULT
                : PendingReason.NO_OPEN_MATCH, note.first(), note.second(), note.day(), null, null)));

        Written written;
        try {
            written = transactions.execute(status -> write(id, reading, placed, manual, now));
        } catch (RuntimeException failure) {
            LOG.warn("Broadcast findings for tournament {} were not written: {}", id, failure.getMessage());
            written = Written.failed(failure.getMessage());
        }
        if (written == null) {
            written = Written.failed("The plan could not be written.");
        }
        if (written.busy()) {
            pending.add(new Pending(PendingReason.DRAFT_BUSY, null, null, null, null, null));
        }

        var outcome = written;
        transactions.executeWithoutResult(status -> {
            var row = follows.findById(id).orElseGet(() -> new BroadcastFollowRecord(id));
            row.read(FollowReport.next(row.getReport(), now, reads, outcome.events(), dedupe(pending),
                    outcome.error()), !outcome.events().isEmpty(), now);
            follows.save(row);
        });
        if (!outcome.events().isEmpty()) {
            LOG.info("Tournament {} took {} changes from its broadcasts.", id, outcome.events().size());
        }
        return !outcome.events().isEmpty();
    }

    /** What a run needs of the tournament, read in one transaction. */
    private @Nullable Reading read(UUID id) {
        var row = plans.findById(id).orElse(null);
        var tournament = tournaments.findById(id).orElse(null);
        if (row == null || row.getContent() == null || tournament == null || tournament.getDeletedAt() != null) {
            return null;
        }
        var plan = row.getContent();
        var content = tournament.getContent();
        var snapshot = inputs.snapshot(id, plan);
        var follow = follows.findById(id).orElse(null);

        var urls = new LinkedHashSet<String>();
        content.links().forEach(link -> urls.add(link.url()));
        if (content.parentTournamentId() != null) {
            tournaments.findById(content.parentTournamentId())
                    .ifPresent(parent -> parent.getContent().links().forEach(link -> urls.add(link.url())));
        }
        Stream.of(plan.organizerPageId(), plan.circuitPageId()).filter(Objects::nonNull)
                .forEach(page -> urls.addAll(channels.pageLinks(page)));

        var names = new ArrayList<TeamNames.Team>();
        for (var team : teams.findAllById(plan.entrants().stream().map(CompetitionPlan.Entry::teamId).toList())) {
            var value = team.getContent();
            names.add(new TeamNames.Team(team.getId(), value.name(), value.shortName(), value.code(),
                    value.aliases()));
        }

        var tags = new LinkedHashSet<String>(follow == null ? List.of() : follow.getTags());
        tags.addAll(defaultTags(content, snapshot));
        var first = content.startsOn() != null ? content.startsOn() : LocalDate.now(clock);
        var last = content.endsOn() != null ? content.endsOn() : first;
        return new Reading(row.getVersion(), plan, snapshot.resolved(), snapshot.series(), List.copyOf(urls),
                List.copyOf(tags), TeamNames.of(names), first, last, zone(plan));
    }

    /**
     * Writes a run's findings into the draft, opens the matches that now have both teams, gives videos to the matches,
     * and publishes when the draft held nothing unpublished before.
     */
    private Written write(UUID id, Reading reading, BroadcastPlanner.Result placed, boolean manual, Instant now) {
        if (placed.placements().isEmpty()) {
            return Written.none();
        }
        archives.lockWrites();
        var row = plans.lock(id).orElse(null);
        if (row == null || row.getVersion() != reading.version()) {
            // The draft changed since it was read: the next run reads it again.
            return Written.none();
        }
        if (!manual && !ACTOR.equals(row.getEditedBy()) && row.getUpdatedAt() != null
                && row.getUpdatedAt().isAfter(now.minus(settings.quietAfterEdit()))) {
            return Written.held();
        }
        boolean clean = clean(id, row);

        var plan = placed.plan();
        try {
            CompetitionRules.validate(plan);
        } catch (IllegalArgumentException | DateTimeException invalid) {
            return Written.failed("The filled plan is not valid: " + invalid.getMessage());
        }
        var current = new HashMap<UUID, Series>(reading.series());
        var resolved = CompetitionResults.resolve(plan, current);
        var matches = new ArrayList<>(plan.matches());
        var events = new ArrayList<Event>();
        boolean seriesChanged = false;

        for (var placement : placed.placements()) {
            var match = matches.get(placement.index());
            var label = match.label();
            if (placement.filled()) {
                events.add(event(now, EventKind.FILLED, match, placement, null));
            }
            if (placement.timed()) {
                events.add(event(now, EventKind.TIMED, match, placement, null));
            }

            if (match.seriesId() == null) {
                var pair = resolved.get(placement.index());
                if (pair.teamAId() == null || pair.teamBId() == null) {
                    continue;
                }
                var main = placement.main();
                var created = series.create(new Series("match-" + UUID.randomUUID(), id, label, match.stageCode(),
                        pair.teamAId(), pair.teamBId(), match.bestOf(), match.scheduledAt(),
                        main == null ? plan.sourceUrl() : main.url(), "", null,
                        plan.repeatPicksAllowed(match.stageCode()), match.title(), null, null,
                        placement.others().stream()
                                .map(other -> new VideoLink(other.url(), other.label()))
                                .toList()),
                        ACTOR);
                matches.set(placement.index(), match.linked(created.id()));
                events.add(event(now, EventKind.OPENED, match, placement, null));
                if (main != null) {
                    events.add(event(now, EventKind.VIDEO_ADDED, match, placement, main.url()));
                }
                seriesChanged = true;
                continue;
            }

            var stored = series.get(match.seriesId());
            var value = stored.content();
            var next = value;
            if (!Objects.equals(value.scheduledAt(), match.scheduledAt())) {
                next = next.planned(value.name(), value.stage(), match.scheduledAt(), value.title());
            }
            var videos = VideoChoice.decide(value.sourceUrl(), value.otherVideos(), placement);
            if (videos.isPresent()) {
                next = withVideos(next, videos.get().sourceUrl(), videos.get().otherVideos());
                events.add(event(now, switch (videos.get().change()) {
                    case ADDED -> EventKind.VIDEO_ADDED;
                    case UPGRADED -> EventKind.VIDEO_UPGRADED;
                    case TIMED -> EventKind.VIDEO_TIMED;
                    case OTHERS -> EventKind.VIDEO_OTHERS;
                }, match, placement, videos.get().sourceUrl()));
            }
            if (!next.equals(value)) {
                series.update(stored.id(), stored.version(), next, ACTOR);
                seriesChanged = true;
            }
        }

        var finished = plan.schedule(matches);
        boolean planChanged = !finished.equals(row.getContent());
        if (!planChanged && !seriesChanged) {
            return Written.none();
        }
        var saved = inputs.snapshot(id, finished);
        if (saved.resolved().stream().anyMatch(match -> !match.consistent())) {
            // Thrown, not returned: the matches opened above are rolled back with the rest of the run.
            throw new IllegalStateException("A linked match no longer agrees with its slots once filled.");
        }

        if (planChanged) {
            row.save(saved.plan(), ACTOR);
            plans.saveAndFlush(row);
        }
        revisions.save(new PlanRevision(id, inputs.snapshot(id, row.getContent()), PlanRevisionAction.SAVE, ACTOR));

        if (clean) {
            var snapshot = inputs.snapshot(id, row.getContent(), true);
            row.publish(snapshot, ACTOR);
            plans.flush();
            revisions.save(new PlanRevision(id, snapshot, PlanRevisionAction.PUBLISH, ACTOR));
            events.addFirst(new Event(now, EventKind.PUBLISHED, null, null, null, null, null));
            return new Written(events, false, null);
        }
        if (row.getPublishedAt() != null) {
            events.addFirst(new Event(now, EventKind.HELD, null, null, null, null, null));
        }
        return new Written(events, false, null);
    }

    /** Whether the draft and its matches are what readers see: nothing a person changed waits to be published. */
    private boolean clean(UUID id, CompetitionPlanRecord row) {
        var published = row.getPublishedSnapshot();
        if (published == null) {
            return false;
        }
        try {
            CompetitionSnapshot draft = inputs.snapshot(id, row.getContent(), true);
            return draft.plan().equals(published.plan()) && draft.series().equals(published.series());
        } catch (RuntimeException failure) {
            return false;
        }
    }

    private View describe(UUID tournamentId) {
        var tournament = requireTournament(tournamentId);
        var row = follows.findById(tournamentId).orElse(null);
        var plan = plans.findById(tournamentId).map(CompetitionPlanRecord::getContent).orElse(null);
        List<String> defaults;
        try {
            defaults = plan == null ? List.of() : defaultTags(tournament, inputs.snapshot(tournamentId, plan));
        } catch (RuntimeException failure) {
            defaults = List.of();
        }
        var today = LocalDate.now(clock.withZone(settings.preferredZone()));
        boolean enabled = row == null || row.isEnabled();
        boolean running = settings.enabled() && enabled && tournament.startsOn() != null
                && !tournament.startsOn().isAfter(today.plusDays(settings.daysBefore()))
                && !(tournament.endsOn() != null ? tournament.endsOn() : tournament.startsOn())
                        .isBefore(today.minusDays(settings.daysAfter()));
        return new View(tournamentId, enabled, row == null ? List.of() : row.getTags(), defaults, running,
                channels.available(), row == null ? null : row.getCheckedAt(), row == null ? null : row.getChangedAt(),
                row == null ? null : row.getReport());
    }

    private Tournament requireTournament(UUID id) {
        return tournaments.findById(id).filter(row -> row.getDeletedAt() == null).map(row -> row.getContent())
                .orElseThrow(TournamentErrors::missing);
    }

    /**
     * Words broadcasts name the tournament by: the circuit's short name with what the tournament's name adds to the
     * circuit's ("AIC 2026", "APL 2025 Spring"), the short name with the year, and the tournament's own name.
     */
    static List<String> defaultTags(Tournament tournament, CompetitionSnapshot snapshot) {
        var tags = new LinkedHashSet<String>();
        var circuit = snapshot.circuit();
        var name = tournament.name() == null ? "" : tournament.name().strip();
        if (circuit != null && circuit.shortName() != null && !circuit.shortName().isBlank()) {
            var shortName = circuit.shortName().strip();
            if (circuit.name() != null
                    && name.toLowerCase(Locale.ROOT).startsWith(circuit.name().strip().toLowerCase(Locale.ROOT))) {
                var rest = name.substring(circuit.name().strip().length()).replaceAll("^[\\s\\-–:·]+", "").strip();
                if (!rest.isEmpty()) {
                    tags.add(shortName + " " + rest);
                }
            }
            var year = tournament.year() != null
                    ? tournament.year()
                    : tournament.startsOn() == null ? null : tournament.startsOn().getYear();
            if (year != null) {
                tags.add(shortName + " " + year);
            }
        }
        if (!name.isEmpty()) {
            tags.add(name);
        }
        return List.copyOf(tags);
    }

    private static BroadcastReading.Upload upload(Broadcast video, boolean preferred) {
        return new BroadcastReading.Upload(video.videoId(), video.channelId(), video.channelTitle(), preferred,
                video.title(), video.description(), video.publishedAt(), video.startedAt(), video.streamed());
    }

    /** An announced stream has no second to link to yet: its start is only planned. */
    private static Sighting timed(Sighting sighting, Broadcast video) {
        if (video.state() != State.UPCOMING) {
            return sighting;
        }
        return new Sighting(sighting.videoId(), sighting.channelId(), sighting.channelTitle(), sighting.preferred(),
                sighting.kind(), sighting.day(), null, sighting.stageHint(), sighting.fixtures());
    }

    /** The series with the videos found for it; one marked as having no video left has one again. */
    private static Series withVideos(Series value, String sourceUrl, List<VideoLink> otherVideos) {
        return new Series(value.code(), value.tournamentId(), value.name(), value.stage(), value.teamAId(),
                value.teamBId(), value.bestOf(), value.scheduledAt(), sourceUrl, value.note(), value.result(),
                value.repeatPicksAllowed(), value.title(), value.broadcast(), value.mvpPlayerId(), otherVideos);
    }

    private static Event event(Instant at, EventKind kind, CompetitionPlan.Match match, Placement placement,
            @Nullable String url) {
        return new Event(at, kind, match.key(), match.label(), placement.first(), placement.second(), url);
    }

    private static List<Pending> dedupe(List<Pending> pending) {
        return List.copyOf(new LinkedHashSet<>(pending));
    }

    private static ZoneId zone(CompetitionPlan plan) {
        try {
            return ZoneId.of(plan.timezone());
        } catch (DateTimeException invalid) {
            return ZoneId.of("Asia/Ho_Chi_Minh");
        }
    }

    /** The tournament as one run reads it. */
    private record Reading(
            long version,
            CompetitionPlan plan,
            List<CompetitionResults.Resolved> resolved,
            Map<UUID, Series> series,
            List<String> channelUrls,
            List<String> tags,
            TeamNames teamNames,
            LocalDate firstDay,
            LocalDate lastDay,
            ZoneId zone
    ) {
        BroadcastReading.Tournament tournament(ZoneId channelZone) {
            var stages = plan.stages().stream().map(stage -> new String[] {stage.code(), stage.name()}).toList();
            return new BroadcastReading.Tournament(tags, teamNames, stages, firstDay, lastDay, zone, channelZone);
        }
    }

    /** What a run wrote. */
    private record Written(
            List<Event> events,
            boolean busy,
            @Nullable String error
    ) {
        static Written none() {
            return new Written(List.of(), false, null);
        }

        static Written held() {
            return new Written(List.of(), true, null);
        }

        static Written failed(@Nullable String error) {
            return new Written(List.of(), false, error);
        }
    }
}
