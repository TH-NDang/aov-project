package com.wikiaov.community.community.internal.livechat.persistence;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface LiveChatMessageRepository extends JpaRepository<LiveChatMessageRecord, UUID> {

    /** The newest messages of a room that are on show, newest first. */
    @Query("""
            select m from LiveChatMessageRecord m
            where m.room = :room and m.hiddenAt is null
            order by m.createdAt desc, m.id desc
            """)
    List<LiveChatMessageRecord> newest(String room, Pageable pageable);

    /** Messages of a room written after {@code since}, hidden ones included, oldest first. */
    @Query("""
            select m from LiveChatMessageRecord m
            where m.room = :room and m.createdAt > :since
            order by m.createdAt asc, m.id asc
            """)
    List<LiveChatMessageRecord> since(String room, Instant since);

    /** How much was written in a room, and when last. */
    interface RoomActivity {
        String getRoom();

        long getMessages();

        Instant getLastAt();
    }

    /** Rooms written in after {@code since}, hidden messages counted too. */
    @Query("""
            select m.room as room, count(m) as messages, max(m.createdAt) as lastAt from LiveChatMessageRecord m
            where m.createdAt > :since group by m.room
            """)
    List<RoomActivity> writtenIn(Instant since);

    /** Messages of a room hidden after {@code since}. */
    @Query("select m.id from LiveChatMessageRecord m where m.room = :room and m.hiddenAt > :since")
    List<UUID> hiddenSince(String room, Instant since);

    /** An account's newest messages in any room, newest first, for the pace a writer may keep. */
    @Query("select m from LiveChatMessageRecord m where m.actor = :actor and m.createdAt > :since order by m.createdAt desc")
    List<LiveChatMessageRecord> writtenSince(String actor, Instant since);
}
