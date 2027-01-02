package com.wikiaov.community.tournament.internal.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.community.tournament.CompetitiveRegion;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public final class TournamentContent {
    private TournamentContent() {
    }

    public record Selection(
            UUID id,
            String name
    ) {
        public boolean present() {
            return id != null || name != null && !name.isBlank();
        }
    }

    /** {@code PARTIAL}: the source showed part of a loadout, so entries may be incomplete or lack an exact name. */
    public enum ObservationStatus {
        UNKNOWN,
        NOT_SHOWN,
        PARTIAL,
        KNOWN
    }

    public enum Lane {
        TOP,
        JUNGLE,
        MID,
        DRAGON,
        SUPPORT
    }

    public enum Side {
        BLUE,
        RED
    }

    public enum EventType {
        BUY,
        SELL,
        UPGRADE,
        SWAP
    }

    /**
     * {@code logoDarkUrl} is the logo drawn on a dark background; without it {@code logoUrl} serves both themes.
     * {@code country} is where the team comes from; {@code region} is the league it plays in now, which it represents at
     * international events. Absent while no one has said. {@code formerLogos} are the logos the team used before,
     * oldest first; they belong to the team's own page, so a publication's copy of the team leaves them out.
     * {@code division} is whether men or women play in it, absent while no one has said.
     */
    public record Team(
            String code,
            String name,
            String shortName,
            String country,
            String logoUrl,
            List<String> aliases,
            String logoDarkUrl,
            @Nullable CompetitiveRegion region,
            List<FormerLogo> formerLogos,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Division division
    ) {
        public Team {
            aliases = aliases == null
                    ? List.of()
                    : aliases.stream().map(value -> value == null ? null : value.strip()).toList();
            formerLogos = formerLogos == null ? List.of() : List.copyOf(formerLogos);
        }

        public Team(String code, String name, String shortName, String country, String logoUrl,
                List<String> aliases, String logoDarkUrl, @Nullable CompetitiveRegion region,
                List<FormerLogo> formerLogos) {
            this(code, name, shortName, country, logoUrl, aliases, logoDarkUrl, region, formerLogos, null);
        }

        public Team(String code, String name, String shortName, String country, String logoUrl,
                List<String> aliases, String logoDarkUrl, @Nullable CompetitiveRegion region) {
            this(code, name, shortName, country, logoUrl, aliases, logoDarkUrl, region, List.of());
        }

        public Team(String code, String name, String shortName, String country, String logoUrl) {
            this(code, name, shortName, country, logoUrl, List.of());
        }

        public Team(String code, String name, String shortName, String country, String logoUrl,
                List<String> aliases) {
            this(code, name, shortName, country, logoUrl, aliases, null);
        }

        public Team(String code, String name, String shortName, String country, String logoUrl,
                List<String> aliases, String logoDarkUrl) {
            this(code, name, shortName, country, logoUrl, aliases, logoDarkUrl, null);
        }

        /** The team as a publication carries it: without the logos it used before. */
        public Team withoutFormerLogos() {
            return formerLogos.isEmpty()
                    ? this
                    : new Team(code, name, shortName, country, logoUrl, aliases, logoDarkUrl, region, List.of(),
                            division);
        }

        /** The teams as a publication carries them. */
        public static Map<UUID, Team> published(Map<UUID, Team> teams) {
            if (teams == null) {
                return null;
            }

            var published = new LinkedHashMap<UUID, Team>();
            teams.forEach((id, team) -> published.put(id, team == null ? null : team.withoutFormerLogos()));
            return published;
        }
    }

    /**
     * A logo a team used before. {@code usedFrom} and {@code usedUntil} are as exact as the source is: a year
     * ({@code 2018}), a month ({@code 2018-10}) or a day ({@code 2018-10-03}), absent when it does not say.
     * {@code label} is the name the team went by under it, or what the logo was for, as the source writes it.
     * {@code sourceUrl} is where the logo and its dates come from.
     */
    public record FormerLogo(
            String url,
            @Nullable String label,
            @Nullable String usedFrom,
            @Nullable String usedUntil,
            @Nullable String sourceUrl
    ) {
        public FormerLogo {
            label = label == null || label.isBlank() ? null : label.strip();
            usedFrom = usedFrom == null || usedFrom.isBlank() ? null : usedFrom.strip();
            usedUntil = usedUntil == null || usedUntil.isBlank() ? null : usedUntil.strip();
            sourceUrl = sourceUrl == null || sourceUrl.isBlank() ? null : sourceUrl;
        }
    }

    /**
     * A player has no picture: {@code photoUrl} of older records and requests is read and dropped, so no answer carries
     * one and saving a record removes it.
     */
    public record Player(
            String code,
            String nickname,
            String fullName,
            String country,
            String photoUrl,
            List<String> aliases,
            LocalDate birthDate,
            Lane lane,
            CareerStatus careerStatus,
            List<String> signatureHeroes
    ) {
        public Player {
            photoUrl = null;
            aliases = aliases == null
                    ? List.of()
                    : aliases.stream().map(value -> value == null ? null : value.strip()).toList();
            careerStatus = careerStatus == null ? CareerStatus.UNKNOWN : careerStatus;
            signatureHeroes = signatureHeroes == null
                    ? List.of()
                    : signatureHeroes.stream().map(value -> value == null ? null : value.strip()).toList();
        }

        public Player(String code, String nickname, String fullName, String country, String photoUrl,
                List<String> aliases) {
            this(code, nickname, fullName, country, photoUrl, aliases, null, null, null, null);
        }

        public Player(String code, String nickname, String fullName, String country) {
            this(code, nickname, fullName, country, null, List.of());
        }

        /**
         * The players as a publication carries them. A nickname stands for the person there: the real name and the birth
         * date stay in the registry, also when an older snapshot was stored with them.
         */
        public static Map<UUID, Player> published(Map<UUID, Player> players) {
            if (players == null) {
                return null;
            }

            var published = new LinkedHashMap<UUID, Player>();
            players.forEach((id, player) -> published.put(id, player.withoutPrivateDetails()));
            return published;
        }

        private Player withoutPrivateDetails() {
            return new Player(code, nickname, null, country, photoUrl, aliases, null, lane, careerStatus,
                    signatureHeroes);
        }
    }

    public enum CareerStatus {
        ACTIVE,
        INACTIVE,
        RETIRED,
        UNKNOWN
    }

    public enum RosterStatus {
        ACTIVE,
        SUBSTITUTE,
        INACTIVE,
        UNKNOWN
    }

    /**
     * A player's line in a team's roster for one tournament. {@code captain} marks the team's captain in that
     * tournament; only {@code true} is kept, so a line without it, as every line written before it, is no captain.
     * {@code shownName} is the name the player went by in that tournament when it is not the profile's nickname: the
     * tournament and its games show it, the player's own page keeps the nickname.
     */
    public record RosterMembership(
            UUID tournamentId,
            UUID teamId,
            UUID playerId,
            Lane lane,
            String jerseyNumber,
            RosterStatus status,
            LocalDate startsOn,
            LocalDate endsOn,
            String sourceUrl,
            Verification verification,
            String note,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Boolean captain,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String shownName
    ) {
        public RosterMembership {
            jerseyNumber = jerseyNumber == null ? null : jerseyNumber.strip();
            status = status == null ? RosterStatus.UNKNOWN : status;
            verification = verification == null ? Verification.UNVERIFIED : verification;
            captain = Boolean.TRUE.equals(captain) ? Boolean.TRUE : null;
            shownName = shownName == null || shownName.isBlank() ? null : shownName.strip();
        }

        public RosterMembership(UUID tournamentId, UUID teamId, UUID playerId, Lane lane, String jerseyNumber,
                RosterStatus status, LocalDate startsOn, LocalDate endsOn, String sourceUrl, Verification verification,
                String note, @Nullable Boolean captain) {
            this(tournamentId, teamId, playerId, lane, jerseyNumber, status, startsOn, endsOn, sourceUrl, verification,
                    note, captain, null);
        }
    }

    /**
     * {@code parentTournamentId} makes this tournament a part of a main event: its qualifier, wildcard, weekly stop or
     * show match. A part keeps its own teams, format, schedule and final table; a main event names no parent.
     * {@code logoDarkUrl} is the logo drawn on a dark background; without it {@code logoUrl} serves both themes.
     * {@code coverUrl} is the wide picture at the top of its page, such as the event's key art; without it the page
     * shows its circuit's cover, or none. {@code videosLost} says the broadcasts are no longer online, hidden or
     * deleted by the channel that streamed them: what only a video shows of a game without a video of its own stays
     * unknown and is not asked for. Only {@code true} is kept. {@code tier} is worked out by the service once the
     * tournament is published and has begun (ADR-078); {@code tierPin} holds the tier an editor set against that. A
     * contest of single players has neither. {@code expectedFrom} and {@code expectedUntil} are the months
     * ({@code 2027-02}) an announced tournament is due in while no day is set (ADR-096); they are dropped once its first
     * day is known. {@code division} is who it is for (ADR-097), absent while no one has said.
     */
    public record Tournament(
            String code,
            String name,
            String region,
            Integer year,
            LocalDate startsOn,
            LocalDate endsOn,
            String sourceUrl,
            String note,
            String logoUrl,
            TournamentTier tier,
            CompetitionType competitionType,
            VenueMode venueMode,
            TournamentStatus status,
            TournamentResult result,
            String localCurrency,
            List<TournamentPlacement> placements,
            List<TournamentAward> awards,
            List<TournamentLink> links,
            UUID parentTournamentId,
            List<CrewMember> broadcast,
            List<StaffMember> staff,
            String logoDarkUrl,
            String coverUrl,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Boolean videosLost,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable TierPin tierPin,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String expectedFrom,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String expectedUntil,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Division division
    ) {
        public Tournament {
            tier = tier == null ? TournamentTier.UNKNOWN : tier;
            competitionType = competitionType == null ? CompetitionType.UNKNOWN : competitionType;
            if (competitionType == CompetitionType.SOLO) {
                tier = TournamentTier.UNKNOWN;
                tierPin = null;
            }
            venueMode = venueMode == null ? VenueMode.UNKNOWN : venueMode;
            status = status == null ? TournamentStatus.UNKNOWN : status;
            placements = placements == null ? List.of() : List.copyOf(placements);
            awards = awards == null ? List.of() : List.copyOf(awards);
            links = links == null ? List.of() : List.copyOf(links);
            broadcast = broadcast == null ? List.of() : List.copyOf(broadcast);
            staff = staff == null ? List.of() : List.copyOf(staff);
            videosLost = Boolean.TRUE.equals(videosLost) ? Boolean.TRUE : null;
            expectedFrom = startsOn != null || expectedFrom == null || expectedFrom.isBlank()
                    ? null
                    : expectedFrom.strip();
            expectedUntil = startsOn != null || expectedUntil == null || expectedUntil.isBlank()
                    ? null
                    : expectedUntil.strip();
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff, String logoDarkUrl, String coverUrl,
                @Nullable Boolean videosLost, @Nullable TierPin tierPin, @Nullable String expectedFrom,
                @Nullable String expectedUntil) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, logoDarkUrl, coverUrl, videosLost, tierPin, expectedFrom, expectedUntil, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff, String logoDarkUrl, String coverUrl,
                @Nullable Boolean videosLost, @Nullable TierPin tierPin) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, logoDarkUrl, coverUrl, videosLost, tierPin, null, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff, String logoDarkUrl, String coverUrl,
                @Nullable Boolean videosLost) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, logoDarkUrl, coverUrl, videosLost, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff, String logoDarkUrl, String coverUrl) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, logoDarkUrl, coverUrl, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff, String logoDarkUrl) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, logoDarkUrl, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId,
                List<CrewMember> broadcast, List<StaffMember> staff) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, broadcast,
                    staff, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links, UUID parentTournamentId) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, parentTournamentId, null,
                    null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result, String localCurrency, List<TournamentPlacement> placements,
                List<TournamentAward> awards, List<TournamentLink> links) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, localCurrency, placements, awards, links, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note, String logoUrl, TournamentTier tier,
                CompetitionType competitionType, VenueMode venueMode, TournamentStatus status,
                TournamentResult result) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, tier, competitionType,
                    venueMode, status, result, null, null, null, null);
        }

        public Tournament(String code, String name, String region, Integer year, LocalDate startsOn,
                LocalDate endsOn, String sourceUrl, String note) {
            this(code, name, region, year, startsOn, endsOn, sourceUrl, note, null, null, null, null, null, null);
        }

        /** As a list shows it, with these lines of the final table: without its note, awards, links, crew and staff. */
        public Tournament listed(List<TournamentPlacement> lines) {
            return new Tournament(code, name, region, year, startsOn, endsOn, null, null, logoUrl, tier,
                    competitionType, venueMode, status, result, localCurrency, lines, null, null, parentTournamentId,
                    null, null, logoDarkUrl, coverUrl, videosLost, null, expectedFrom, expectedUntil, division);
        }

        /** The same tournament in another tier. */
        public Tournament inTier(TournamentTier value) {
            return value == tier
                    ? this
                    : new Tournament(code, name, region, year, startsOn, endsOn, sourceUrl, note, logoUrl, value,
                            competitionType, venueMode, status, result, localCurrency, placements, awards, links,
                            parentTournamentId, broadcast, staff, logoDarkUrl, coverUrl, videosLost, tierPin,
                            expectedFrom, expectedUntil, division);
        }
    }

    /** The tier an editor gives a tournament whatever its points say, and why: a case the criteria do not cover. */
    public record TierPin(
            TournamentTier tier,
            String reason
    ) {
        public TierPin {
            reason = reason == null ? null : reason.strip();
        }
    }

    public enum TournamentTier {
        S,
        A,
        B,
        C,
        D,
        UNKNOWN
    }

    /**
     * One line of a tournament's final table. {@code teamId} links a registered team when one is known;
     * {@code teamName} stays readable either way. {@code place} is text because a line can be shared ("5-8").
     */
    public record TournamentPlacement(
            String place,
            UUID teamId,
            String teamName,
            BigDecimal prizeUsd,
            BigDecimal prizeLocal,
            String lastOpponent,
            String lastScore
    ) {
    }

    /**
     * An individual or team prize such as MVP. {@code playerId} and {@code teamId} link the registered player and team
     * when they are known; {@code recipientName} and {@code teamName} stay readable either way.
     */
    public record TournamentAward(
            String title,
            UUID playerId,
            String recipientName,
            String teamName,
            BigDecimal prizeUsd,
            BigDecimal prizeLocal,
            UUID teamId
    ) {
        public TournamentAward(String title, UUID playerId, String recipientName, String teamName,
                BigDecimal prizeUsd, BigDecimal prizeLocal) {
            this(title, playerId, recipientName, teamName, prizeUsd, prizeLocal, null);
        }
    }

    /** What a person did on the broadcast of a tournament or a match. */
    public enum BroadcastRole {
        HOST,
        CASTER,
        INTERVIEWER,
        GUEST_ANALYST
    }

    /** What a person did for a team at one tournament. */
    public enum StaffRole {
        COACH,
        TEAM_ANALYST
    }

    /** A person of the broadcast, named by their individual profile page. */
    public record CrewMember(
            UUID pageId,
            BroadcastRole role
    ) {
    }

    /**
     * A member of a team's staff at one tournament, named by their individual profile page. {@code title} is the
     * wording shown as written, such as an assistant coach.
     */
    public record StaffMember(
            UUID teamId,
            UUID pageId,
            StaffRole role,
            String title
    ) {
        public StaffMember {
            title = title == null || title.isBlank() ? null : title.strip();
        }
    }

    public record TournamentLink(
            String label,
            String url
    ) {
    }

    public enum CompetitionType {
        LEAGUE,
        CUP,
        QUALIFIER,
        SHOWMATCH,
        /** One player against one, beside the event of the teams: it has no tier, as tiers are given to events of teams. */
        SOLO,
        OTHER,
        UNKNOWN
    }

    /**
     * Who a tournament is for, or who plays in a team. {@code OPEN} is a tournament both may enter; a team is men's or
     * women's.
     */
    public enum Division {
        MEN,
        WOMEN,
        OPEN
    }

    public enum VenueMode {
        ONLINE,
        OFFLINE,
        HYBRID,
        UNKNOWN
    }

    public enum TournamentStatus {
        UPCOMING,
        ONGOING,
        FINISHED,
        /** Called off, before its first match or part of the way through. */
        CANCELLED,
        ANNOUNCED,
        UNKNOWN
    }

    public enum Verification {
        PRIMARY,
        SECONDARY_CORROBORATED,
        SECONDARY_CAPTURE,
        SECONDARY_PRESS_ONLY,
        UNVERIFIED
    }

    public record TournamentResult(
            String winnerName,
            String runnerUpName,
            Integer winnerScore,
            Integer runnerUpScore,
            String sourceUrl,
            Verification verification,
            LocalDate verifiedOn
    ) {
        public TournamentResult {
            winnerName = winnerName == null ? null : winnerName.strip();
            runnerUpName = runnerUpName == null ? null : runnerUpName.strip();
            verification = verification == null ? Verification.UNVERIFIED : verification;
        }
    }

    /**
     * Another video of a match or a game than its {@code sourceUrl}, such as a re-stream with commentators of another
     * language. {@code sourceUrl} stays the video of the organizer's own channel: every video second recorded for the
     * game (its 0:00, its ban/pick turns) is a second of that video and never of these.
     */
    public record VideoLink(
            String url,
            @Nullable String label
    ) {
        public VideoLink {
            url = url == null ? null : url.strip();
            label = label == null || label.isBlank() ? null : label.strip();
        }
    }

    /**
     * {@code videoLost}: no video of the match is left, as its channel hid or deleted it, so nothing only a video shows
     * is asked of its games. It says nothing once the match has a video again.
     */
    public record Series(
            String code,
            UUID tournamentId,
            String name,
            String stage,
            UUID teamAId,
            UUID teamBId,
            Integer bestOf,
            Instant scheduledAt,
            String sourceUrl,
            String note,
            SeriesResult result,
            boolean repeatPicksAllowed,
            @Nullable MatchTitle title,
            List<CrewMember> broadcast,
            @Nullable UUID mvpPlayerId,
            List<VideoLink> otherVideos,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Boolean videoLost
    ) {
        public Series {
            broadcast = broadcast == null ? List.of() : List.copyOf(broadcast);
            otherVideos = otherVideos == null ? List.of() : List.copyOf(otherVideos);
            videoLost = Boolean.TRUE.equals(videoLost) ? true : null;
        }

        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note, SeriesResult result,
                boolean repeatPicksAllowed, @Nullable MatchTitle title, List<CrewMember> broadcast,
                @Nullable UUID mvpPlayerId, List<VideoLink> otherVideos) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, result,
                    repeatPicksAllowed, title, broadcast, mvpPlayerId, otherVideos, null);
        }

        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note, SeriesResult result,
                boolean repeatPicksAllowed, @Nullable MatchTitle title, List<CrewMember> broadcast,
                @Nullable UUID mvpPlayerId) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, result,
                    repeatPicksAllowed, title, broadcast, mvpPlayerId, null);
        }

        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note, SeriesResult result,
                boolean repeatPicksAllowed, @Nullable MatchTitle title) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, result,
                    repeatPicksAllowed, title, null, null);
        }

        /** The same series moved to where its planned match now stands; who played and who worked it stay. */
        public Series planned(String name, String stage, Instant scheduledAt, @Nullable MatchTitle title) {
            return new Series(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note,
                    result, repeatPicksAllowed, title, broadcast, mvpPlayerId, otherVideos, videoLost);
        }

        /**
         * A series without a title: {@code name} alone says what it is. {@code repeatPicksAllowed}: this match was
         * played without the rule against re-picking a hero.
         */
        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note, SeriesResult result,
                boolean repeatPicksAllowed) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, result,
                    repeatPicksAllowed, null);
        }

        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note, SeriesResult result) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, result,
                    false);
        }

        public Series(String code, UUID tournamentId, String name, String stage, UUID teamAId, UUID teamBId,
                Integer bestOf, Instant scheduledAt, String sourceUrl, String note) {
            this(code, tournamentId, name, stage, teamAId, teamBId, bestOf, scheduledAt, sourceUrl, note, null);
        }
    }

    public record SeriesResult(
            Integer scoreA,
            Integer scoreB,
            String sourceUrl,
            Verification verification,
            LocalDate verifiedOn
    ) {
        public SeriesResult {
            verification = verification == null ? Verification.UNVERIFIED : verification;
        }
    }

    public record ArcanaAllocation(
            Selection selection,
            Integer count,
            String color
    ) {
    }

    /** An omitted {@code primary} flag means a secondary branch. */
    public record EnchantmentAllocation(
            Selection selection,
            Boolean primary,
            Integer tier,
            String branchCode
    ) {
        public EnchantmentAllocation {
            primary = Boolean.TRUE.equals(primary);
        }
    }

    /** An observed loadout; {@code observedAtSeconds} is the game second the source showed it. */
    public record Loadout<T>(
            ObservationStatus status,
            List<T> entries,
            String note,
            Integer observedAtSeconds
    ) {
        public Loadout {
            entries = entries == null ? List.of() : List.copyOf(entries);
            status = status == null ? ObservationStatus.UNKNOWN : status;
        }

        public Loadout(ObservationStatus status, List<T> entries, String note) {
            this(status, entries, note, null);
        }
    }

    /** An omitted {@code known} flag means the slot was not readable in the source. */
    public record InventorySlot(
            Integer slot,
            Boolean known,
            Selection item
    ) {
        public InventorySlot {
            known = Boolean.TRUE.equals(known);
        }
    }

    public record EquipmentSnapshot(
            Integer atSeconds,
            List<InventorySlot> slots,
            String note
    ) {
        public EquipmentSnapshot {
            slots = slots == null ? List.of() : List.copyOf(slots);
        }
    }

    public record EquipmentEvent(
            Integer atSeconds,
            EventType type,
            Selection item,
            Selection replacedItem,
            Integer fromSlot,
            Integer toSlot,
            String note
    ) {
    }

    /**
     * Where the first lists of items put an item (25/11/2026): held to the end, given up, or bought for a moment. Read
     * once into {@link BuildRole} and {@link BuildStep#sold()} and never written again.
     */
    public enum BuildPlace {
        KEPT,
        REPLACED,
        SITUATIONAL
    }

    /**
     * What an item was bought for: the build itself, or protection, such as a revive or an item that saves its holder for
     * a moment. Whether an item has an active effect says nothing of it.
     */
    public enum BuildRole {
        CORE,
        PROTECTIVE
    }

    /**
     * An item of tier 2 or 3 a player built, in the order it was built; a second purchase of the same item is no second
     * step. {@code from} are the items that went into it, of a lower tier unless its recipe names one of its own; one of
     * them that is an earlier step went into it then. {@code replaces} are earlier steps sold for it, and {@code sold}
     * says that this one was sold for something nobody recorded. {@code atSeconds} is known only for some. What became
     * of each item is read with {@link BuildPath}. {@code place} is only read from the first lists.
     */
    public record BuildStep(
            Selection item,
            List<Selection> from,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<Selection> replaces,
            BuildRole role,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) Boolean sold,
            Integer atSeconds,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable BuildPlace place
    ) {
        public BuildStep {
            from = from == null ? List.of() : List.copyOf(from);
            replaces = replaces == null ? List.of() : List.copyOf(replaces);
            sold = Boolean.TRUE.equals(sold);
            if (role == null) {
                role = place == BuildPlace.SITUATIONAL ? BuildRole.PROTECTIVE : BuildRole.CORE;
            }
        }

        public BuildStep(Selection item, List<Selection> from, List<Selection> replaces, BuildRole role, boolean sold,
                Integer atSeconds) {
            this(item, from, replaces, role, sold, atSeconds, null);
        }
    }

    /**
     * One player's numbers when the game ended, as the broadcast showed them: the score panel in the last frames before
     * the core fell, or the organizer's stats screen after it (ADR-061). Gold and damage are as shown, rounded by the
     * broadcast; a number stays null where neither showed it.
     */
    public record PlayerStats(
            Integer kills,
            Integer deaths,
            Integer assists,
            Integer gold,
            Integer damageDealt,
            Integer damageTaken
    ) {
    }

    /**
     * A team's numbers when the game ended: its K/D/A and gold, the towers it destroyed and the objectives it slew. The
     * broadcasts call those DRAGON (the abyssal dragon), SLAYER (the dark slayer) and BOSS (ADR-061).
     */
    public record SideStats(
            Integer kills,
            Integer deaths,
            Integer assists,
            Integer gold,
            Integer towers,
            Integer dragons,
            Integer slayers,
            Integer bosses
    ) {
    }

    public record Participant(
            UUID playerId,
            Lane lane,
            Selection hero,
            Selection spell,
            Loadout<ArcanaAllocation> arcana,
            Loadout<EnchantmentAllocation> enchantments,
            List<EquipmentSnapshot> equipmentSnapshots,
            List<EquipmentEvent> equipmentEvents,
            String note,
            Integer spellObservedAtSeconds,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<BuildStep> build,
            @JsonInclude(JsonInclude.Include.NON_NULL) PlayerStats stats
    ) {
        public Participant {
            arcana = arcana == null ? new Loadout<>(null, null, null) : arcana;
            enchantments = enchantments == null ? new Loadout<>(null, null, null) : enchantments;
            equipmentSnapshots = equipmentSnapshots == null ? List.of() : List.copyOf(equipmentSnapshots);
            equipmentEvents = equipmentEvents == null ? List.of() : List.copyOf(equipmentEvents);
            build = build == null ? List.of() : BuildPath.current(build);
        }

        public Participant(UUID playerId, Lane lane, Selection hero, Selection spell,
                Loadout<ArcanaAllocation> arcana, Loadout<EnchantmentAllocation> enchantments,
                List<EquipmentSnapshot> equipmentSnapshots, List<EquipmentEvent> equipmentEvents, String note,
                Integer spellObservedAtSeconds, List<BuildStep> build) {
            this(playerId, lane, hero, spell, arcana, enchantments, equipmentSnapshots, equipmentEvents, note,
                    spellObservedAtSeconds, build, null);
        }

        public Participant(UUID playerId, Lane lane, Selection hero, Selection spell,
                Loadout<ArcanaAllocation> arcana, Loadout<EnchantmentAllocation> enchantments,
                List<EquipmentSnapshot> equipmentSnapshots, List<EquipmentEvent> equipmentEvents, String note,
                Integer spellObservedAtSeconds) {
            this(playerId, lane, hero, spell, arcana, enchantments, equipmentSnapshots, equipmentEvents, note,
                    spellObservedAtSeconds, null, null);
        }

        public Participant(UUID playerId, Lane lane, Selection hero, Selection spell,
                Loadout<ArcanaAllocation> arcana, Loadout<EnchantmentAllocation> enchantments,
                List<EquipmentSnapshot> equipmentSnapshots, List<EquipmentEvent> equipmentEvents, String note) {
            this(playerId, lane, hero, spell, arcana, enchantments, equipmentSnapshots, equipmentEvents, note, null,
                    null, null);
        }
    }

    public record GameSide(
            Side side,
            UUID teamId,
            List<Selection> bans,
            List<Participant> participants,
            @JsonInclude(JsonInclude.Include.NON_NULL) SideStats stats
    ) {
        public GameSide {
            bans = bans == null ? List.of() : List.copyOf(bans);
            participants = participants == null ? List.of() : List.copyOf(participants);
        }

        public GameSide(Side side, UUID teamId, List<Selection> bans, List<Participant> participants) {
            this(side, teamId, bans, participants, null);
        }
    }

    public enum TimelineKind {
        KILL,
        OBJECTIVE,
        NOTE
    }

    public enum ObjectiveKind {
        DARK_SLAYER,
        ABYSSAL_DRAGON,
        TURRET,
        BASE,
        OTHER
    }

    /** A participant position inside one game, independent of which player filled it. */
    public record Seat(
            Side side,
            Lane lane
    ) {
    }

    /**
     * A broadcast stoppage: the game clock holds at {@code atSeconds} for {@code durationSeconds} of video.
     * {@code side} is the team that called it, null where nobody recorded who did (games before AIC 2026).
     */
    public record VodPause(
            Integer atSeconds,
            Integer durationSeconds,
            Side side
    ) {
    }

    /**
     * An observed moment on the game clock. Kills use killer/victim/assists, objectives use side/objective/by and
     * notes use title with an optional side. Equipment changes stay in each participant's equipment events.
     */
    public record TimelineEvent(
            String id,
            Integer atSeconds,
            TimelineKind kind,
            Seat killer,
            Seat victim,
            List<Seat> assists,
            Side side,
            ObjectiveKind objective,
            Seat by,
            String title,
            String note
    ) {
        public TimelineEvent {
            assists = assists == null ? List.of() : List.copyOf(assists);
            title = title == null ? null : title.strip();
            note = note == null ? null : note.strip();
        }
    }

    /**
     * A teamfight on the game clock, from its first blow to when the teams part. {@code favoured} is the team that came
     * out ahead and null when neither did; {@code place} is the code of a battlefield map area or lane; the kill counts
     * are the lives each team took in it and stay null when nobody counted; the scores are the team kills the
     * broadcast's scoreboard showed when it ended, from which the next fight's counts start; {@code videoId} names the
     * organizer's short of it on YouTube.
     */
    public record Fight(
            String id,
            Integer fromSeconds,
            Integer toSeconds,
            Side favoured,
            String place,
            Integer blueKills,
            Integer redKills,
            Integer blueScore,
            Integer redScore,
            boolean highlight,
            String videoId,
            String note
    ) {
        public Fight {
            place = place == null || place.isBlank() ? null : place.strip();
            videoId = videoId == null || videoId.isBlank() ? null : videoId.strip();
            note = note == null || note.isBlank() ? null : note.strip();
        }
    }

    public record GameTimeline(
            List<VodPause> pauses,
            List<TimelineEvent> events,
            List<Fight> fights
    ) {
        public static final GameTimeline EMPTY = new GameTimeline(List.of(), List.of(), List.of());

        public GameTimeline {
            pauses = pauses == null ? List.of() : List.copyOf(pauses);
            events = events == null ? List.of() : List.copyOf(events);
            fights = fights == null ? List.of() : List.copyOf(fights);
        }
    }

    public enum DraftKind {
        BAN,
        PICK
    }

    /** One ban/pick turn in the order it was taken; {@code atSecond} is a position in the game video. */
    public record DraftTurn(
            Integer order,
            DraftKind kind,
            Side side,
            Selection hero,
            Integer atSecond
    ) {
    }

    /**
     * The ban/pick phase as seen in the game video: when it starts, the turns in order and when line-ups are locked
     * after teammates swap heroes. Times are video seconds of the game source, like the game start.
     */
    public record GameDraft(
            Integer startSecond,
            Integer lockedSecond,
            List<DraftTurn> turns
    ) {
        public static final GameDraft EMPTY = new GameDraft(null, null, List.of());

        public GameDraft {
            turns = turns == null ? List.of() : List.copyOf(turns);
        }
    }

    /** How the teams of a game got their heroes when they did not draft them: no hero is banned, and both may field one. */
    public enum PickMode {
        /** Both teams picked at once, without seeing each other's heroes. */
        BLIND,
        /** Both teams had to field the same five heroes. */
        SAME_HEROES
    }

    /** What a source writes wrong of a game. */
    public enum SourceFault {
        /** The heroes of the two teams stand under each other's name. */
        TEAMS_SWAPPED,
        PICK,
        BAN,
        /** Anything else, told by the note. */
        OTHER
    }

    /**
     * A point on which a page the game was taken from, such as its Liquipedia page, is wrong, so a reader who checks
     * that page knows why the two differ (ADR-063). The game itself holds what is right. For a pick or a ban of
     * {@code teamId}, {@code written} is the hero the source names, absent when it leaves the turn out, and
     * {@code correct} the one of the game, absent when nobody knows it. {@code evidenceUrl} is the video that shows it,
     * at {@code evidenceSecond}.
     *
     * <p>{@code unsettled} marks a pick or a ban that contradicts the rules of the match while no video is left to tell
     * what is right. The game keeps it as the source writes it and no statistic counts it. Null unless it is so.
     */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record SourceCorrection(
            String sourceUrl,
            SourceFault fault,
            @Nullable UUID teamId,
            @Nullable Selection written,
            @Nullable Selection correct,
            @Nullable String evidenceUrl,
            @Nullable Integer evidenceSecond,
            @Nullable LocalDate checkedOn,
            @Nullable String note,
            @Nullable Boolean unsettled
    ) {
        public SourceCorrection {
            sourceUrl = sourceUrl == null ? null : sourceUrl.strip();
            written = written == null || !written.present() ? null : written;
            correct = correct == null || !correct.present() ? null : correct;
            evidenceUrl = evidenceUrl == null || evidenceUrl.isBlank() ? null : evidenceUrl.strip();
            note = note == null || note.isBlank() ? null : note.strip();
            unsettled = Boolean.TRUE.equals(unsettled) ? Boolean.TRUE : null;
        }

        /** A point on which the source is known to be wrong. */
        public SourceCorrection(String sourceUrl, SourceFault fault, @Nullable UUID teamId,
                @Nullable Selection written, @Nullable Selection correct, @Nullable String evidenceUrl,
                @Nullable Integer evidenceSecond, @Nullable LocalDate checkedOn, @Nullable String note) {
            this(sourceUrl, fault, teamId, written, correct, evidenceUrl, evidenceSecond, checkedOn, note, null);
        }
    }

    public record Game(
            UUID seriesId,
            Integer number,
            String region,
            String locale,
            UUID seasonId,
            UUID patchVariantId,
            Instant startedAt,
            Integer durationSeconds,
            Side winner,
            String sourceUrl,
            Integer sourceTimestampSeconds,
            String note,
            List<GameSide> sides,
            Boolean includeUnscoped,
            GameTimeline timeline,
            GameDraft draft,
            @Nullable UUID mvpPlayerId,
            List<VideoLink> otherVideos,
            List<SourceCorrection> sourceCorrections,
            @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable PickMode pickMode
    ) {
        /**
         * Clients may omit {@code includeUnscoped}; it then keeps the catalog to the game's season and patch.
         * {@code pickMode} is null for a game that was drafted.
         */
        public Game {
            includeUnscoped = Boolean.TRUE.equals(includeUnscoped);
            sides = sides == null ? List.of() : List.copyOf(sides);
            timeline = timeline == null ? GameTimeline.EMPTY : timeline;
            draft = draft == null ? GameDraft.EMPTY : draft;
            otherVideos = otherVideos == null ? List.of() : List.copyOf(otherVideos);
            sourceCorrections = sourceCorrections == null ? List.of() : List.copyOf(sourceCorrections);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, Boolean includeUnscoped,
                GameTimeline timeline, GameDraft draft, @Nullable UUID mvpPlayerId, List<VideoLink> otherVideos,
                List<SourceCorrection> sourceCorrections) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, timeline, draft, mvpPlayerId,
                    otherVideos, sourceCorrections, null);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, Boolean includeUnscoped,
                GameTimeline timeline, GameDraft draft, @Nullable UUID mvpPlayerId, List<VideoLink> otherVideos) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, timeline, draft, mvpPlayerId,
                    otherVideos, null);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, Boolean includeUnscoped,
                GameTimeline timeline, GameDraft draft, @Nullable UUID mvpPlayerId) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, timeline, draft, mvpPlayerId,
                    null);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, Boolean includeUnscoped,
                GameTimeline timeline, GameDraft draft) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, timeline, draft, null);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, boolean includeUnscoped,
                GameTimeline timeline) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, timeline, null);
        }

        public Game(UUID seriesId, Integer number, String region, String locale, UUID seasonId, UUID patchVariantId,
                Instant startedAt, Integer durationSeconds, Side winner, String sourceUrl,
                Integer sourceTimestampSeconds, String note, List<GameSide> sides, boolean includeUnscoped) {
            this(seriesId, number, region, locale, seasonId, patchVariantId, startedAt, durationSeconds, winner,
                    sourceUrl, sourceTimestampSeconds, note, sides, includeUnscoped, null, null);
        }
    }

    /**
     * {@code components} are the items an item is made of, where the wiki has verified its recipe; {@code active} says
     * that an item has an effect its holder uses. {@code activation} is how an emblem works in a game, as the wiki
     * records it: {@code PASSIVE}, {@code ACTIVE} (a button the player presses, which a broadcast shows) or
     * {@code TALENT_UPGRADE} (it changes the spell and its picture), or {@code UNKNOWN}; absent for everything else.
     * {@code shop} is where the game's shop lists an item, so a picker can browse items as the game shows them; absent
     * for everything else and in the snapshot a published game keeps. {@code statKeys} are the stats an arcana gives,
     * by the wiki's stat codes, so a screen can set arcana that look alike side by side; empty for everything else
     * and in snapshots kept before they were recorded. {@code formOf} is the hero that holds a hero as one of its forms
     * (ADR-024), so a team can be held to one form of a hero in a game; absent for every other entry. {@code stats} are
     * the stats of {@code statKeys} with what one arcana gives of each, so a screen can add up an arcana page as the
     * game does; empty for everything else and in snapshots kept before 11/12/2026. {@code removedInPatch} is the code of
     * the patch that took an item, arcana, emblem or spell out of the game, for an entry a game without a patch may
     * still pick (ADR-065); absent for everything still in the game.
     */
    public record Reference(
            UUID id,
            String code,
            String name,
            String iconUrl,
            Integer tier,
            String color,
            String branchCode,
            UUID revisionId,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<UUID> components,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) Boolean active,
            @JsonInclude(JsonInclude.Include.NON_NULL) String activation,
            @JsonInclude(JsonInclude.Include.NON_NULL) ShopPlace shop,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<String> statKeys,
            @JsonInclude(JsonInclude.Include.NON_NULL) UUID formOf,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<ReferenceStat> stats,
            @JsonInclude(JsonInclude.Include.NON_NULL) String removedInPatch
    ) {
        public Reference {
            components = components == null ? List.of() : List.copyOf(components);
            active = Boolean.TRUE.equals(active);
            statKeys = statKeys == null ? List.of() : List.copyOf(statKeys);
            stats = stats == null ? List.of() : List.copyOf(stats);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active, String activation,
                ShopPlace shop, List<String> statKeys, UUID formOf, List<ReferenceStat> stats) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, activation, shop,
                    statKeys, formOf, stats, null);
        }

        /** The same entry, marked as taken out of the game by the patch {@code patchCode}. */
        public Reference asRemovedIn(String patchCode) {
            return new Reference(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active,
                    activation, shop, statKeys, formOf, stats, patchCode);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active, String activation,
                ShopPlace shop, List<String> statKeys, UUID formOf) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, activation, shop,
                    statKeys, formOf, null);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active, String activation,
                ShopPlace shop, List<String> statKeys) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, activation, shop,
                    statKeys, (UUID) null);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active, String activation,
                ShopPlace shop) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, activation, shop,
                    null);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active, String activation) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, activation,
                    (ShopPlace) null);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components, Boolean active) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, active, null);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, null, false);
        }

        public Reference(UUID id, String code, String name, String iconUrl, Integer tier, String color,
                String branchCode, UUID revisionId, List<UUID> components) {
            this(id, code, name, iconUrl, tier, color, branchCode, revisionId, components, false);
        }
    }

    /**
     * What one arcana gives of a stat: the wiki's stat code, the figure, and {@code unit} where the wiki gives one (a
     * percent).
     */
    public record ReferenceStat(
            String key,
            double value,
            @JsonInclude(JsonInclude.Include.NON_NULL) String unit
    ) {
    }

    /**
     * Where the game's shop lists an item: its group ({@code category}, an item category code of the wiki such as
     * {@code cong}), and its cell, a column and a row of that group, while the wiki knows it. {@code variant} names the
     * set of the group the item belongs to where the group has more than one, as the support items of an element.
     */
    public record ShopPlace(
            String category,
            Integer row,
            Integer column,
            @JsonInclude(JsonInclude.Include.NON_NULL) String variant
    ) {
    }

    /** A group of the game's shop, in the catalog's language; {@code iconUrl} while the wiki has a picture of it. */
    public record ItemCategory(
            String code,
            String name,
            @JsonInclude(JsonInclude.Include.NON_NULL) String iconUrl
    ) {
    }

    /**
     * {@code itemCategories} are the groups of the shop in the wiki's order, which a game's own snapshot does not
     * keep.
     */
    public record Catalog(
            List<Reference> heroes,
            List<Reference> items,
            List<Reference> arcana,
            List<Reference> enchantments,
            List<Reference> spells,
            ResolvedContext resolvedContext,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<ItemCategory> itemCategories
    ) {
        public Catalog {
            heroes = List.copyOf(heroes);
            items = List.copyOf(items);
            arcana = List.copyOf(arcana);
            enchantments = List.copyOf(enchantments);
            spells = List.copyOf(spells);
            itemCategories = itemCategories == null ? List.of() : List.copyOf(itemCategories);
        }

        public Catalog(List<Reference> heroes, List<Reference> items, List<Reference> arcana,
                List<Reference> enchantments, List<Reference> spells, ResolvedContext resolvedContext) {
            this(heroes, items, arcana, enchantments, spells, resolvedContext, null);
        }
    }

    /**
     * The market, season and patch a catalog was read in. {@code borrowed} names the lists the patch holds nothing of,
     * which were read from a later patch of the same season instead.
     */
    public record ResolvedContext(
            String region,
            String locale,
            UUID rulesetId,
            UUID seasonId,
            String seasonName,
            UUID patchVariantId,
            String patchCode,
            String patchTitle,
            boolean unknown,
            boolean includeUnscoped,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) List<BorrowedList> borrowed
    ) {
        public ResolvedContext {
            borrowed = borrowed == null ? List.of() : List.copyOf(borrowed);
        }

        public ResolvedContext(String region, String locale, UUID rulesetId, UUID seasonId, String seasonName,
                UUID patchVariantId, String patchCode, String patchTitle, boolean unknown, boolean includeUnscoped) {
            this(region, locale, rulesetId, seasonId, seasonName, patchVariantId, patchCode, patchTitle, unknown,
                    includeUnscoped, List.of());
        }

        public ResolvedContext withBorrowed(List<BorrowedList> lists) {
            return new ResolvedContext(region, locale, rulesetId, seasonId, seasonName, patchVariantId, patchCode,
                    patchTitle, unknown, includeUnscoped, lists);
        }
    }

    /**
     * A reference list, such as {@code enchantments}, that the patch of a game holds nothing of and that was read from a
     * later patch of the same season.
     */
    public record BorrowedList(
            String kind,
            UUID patchVariantId,
            String patchCode,
            String patchTitle
    ) {
    }

    /**
     * A game as readers see it. {@code drafting} marks one published while its match was being played and its draft
     * was still under way: only its match shows it, and lists and statistics wait until every hero is picked. Snapshots
     * published before the flag existed have no such field and read as not drafting. {@code shownNames} are the names
     * players went by in the tournament, from their roster lines, where those are not their nicknames.
     */
    public record PublishedGame(
            UUID id,
            Instant publishedAt,
            Game content,
            Map<UUID, Team> teams,
            Map<UUID, Player> players,
            Catalog catalog,
            Series series,
            Tournament tournament,
            ResolvedContext resolvedContext,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) Boolean drafting,
            @JsonInclude(JsonInclude.Include.NON_EMPTY) Map<UUID, String> shownNames
    ) {
        public PublishedGame {
            teams = Team.published(teams);
            players = Player.published(players);
            drafting = Boolean.TRUE.equals(drafting);
            shownNames = shownNames == null ? Map.of() : Map.copyOf(shownNames);
        }
    }
}
