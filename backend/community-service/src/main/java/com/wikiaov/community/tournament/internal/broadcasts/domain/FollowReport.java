package com.wikiaov.community.tournament.internal.broadcasts.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * What following a tournament's broadcasts found and did (ADR-049), as Admin shows it: the channels read on the last
 * run, the changes of recent runs, newest first, and what the last run could not place. Codes, not sentences: Admin
 * words them in the reader's language.
 */
public record FollowReport(
        Instant checkedAt,
        List<ChannelRead> channels,
        List<Event> events,
        List<Pending> pending,
        @Nullable String error
) {
    /** Changes kept across runs. */
    public static final int MAX_EVENTS = 80;
    /** Open items kept from one run. */
    public static final int MAX_PENDING = 40;

    public FollowReport {
        channels = channels == null ? List.of() : List.copyOf(channels);
        events = events == null ? List.of() : List.copyOf(events);
        pending = pending == null ? List.of() : List.copyOf(pending);
    }

    /** A report of a new run: its own findings, then the changes of earlier runs up to the limit. */
    public static FollowReport next(@Nullable FollowReport previous, Instant at, List<ChannelRead> channels,
            List<Event> events, List<Pending> pending, @Nullable String error) {
        var kept = new ArrayList<>(events);
        if (previous != null) {
            kept.addAll(previous.events());
        }
        if (kept.size() > MAX_EVENTS) {
            kept.subList(MAX_EVENTS, kept.size()).clear();
        }
        var open = new ArrayList<>(pending);
        if (open.size() > MAX_PENDING) {
            open.subList(MAX_PENDING, open.size()).clear();
        }
        return new FollowReport(at, channels, kept, open, error);
    }

    /** One channel of the last run: how many of its uploads named the tournament, and whether it was read to the end. */
    public record ChannelRead(
            String id,
            String title,
            boolean preferred,
            int videos,
            boolean complete,
            @Nullable String error
    ) {
    }

    public enum EventKind {
        /** Teams were put into an open match. */
        FILLED,
        /** An open match got the hour the broadcast gives. */
        TIMED,
        /** The match was opened for results: its series was created. */
        OPENED,
        /** The match got its first video. */
        VIDEO_ADDED,
        /** The stream of the day gave way to the video of the match. */
        VIDEO_UPGRADED,
        /** The stream the match used now opens at the match. */
        VIDEO_TIMED,
        /** Videos of other official channels were added beside the main one. */
        VIDEO_OTHERS,
        /** The changes were published at once: the draft held nothing else. */
        PUBLISHED,
        /** The changes stay in the draft, which holds edits of a person not yet published. */
        HELD
    }

    public record Event(
            Instant at,
            EventKind kind,
            @Nullable String matchKey,
            @Nullable String matchLabel,
            @Nullable UUID teamA,
            @Nullable UUID teamB,
            @Nullable String url
    ) {
    }

    public enum PendingReason {
        /** No open match of a stage both teams play fits the pairing. */
        NO_OPEN_MATCH,
        /** The pairing's match waits for the score of an earlier match. */
        WAITS_FOR_RESULT,
        /** A name in a title that no team of the tournament answers to. */
        UNKNOWN_TEAM,
        /** A person saved the draft a moment ago; it is written on a later run. */
        DRAFT_BUSY
    }

    public record Pending(
            PendingReason reason,
            @Nullable UUID teamA,
            @Nullable UUID teamB,
            @Nullable LocalDate day,
            @Nullable String name,
            @Nullable String videoId
    ) {
    }
}
