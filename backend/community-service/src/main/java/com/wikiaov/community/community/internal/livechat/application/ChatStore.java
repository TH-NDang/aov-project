package com.wikiaov.community.community.internal.livechat.application;

import com.wikiaov.community.community.internal.livechat.domain.ChatMessage;
import com.wikiaov.community.community.internal.livechat.domain.ChatRoomKey;
import com.wikiaov.community.community.internal.livechat.domain.ChatSource;
import com.wikiaov.community.community.internal.livechat.persistence.LiveChatMessageRecord;
import com.wikiaov.community.community.internal.livechat.persistence.LiveChatMessageRepository;
import com.wikiaov.community.community.internal.livechat.persistence.LiveChatMessageRepository.RoomActivity;
import com.wikiaov.community.community.internal.livechat.persistence.LiveChatMute;
import com.wikiaov.community.community.internal.livechat.persistence.LiveChatMuteRepository;
import com.wikiaov.community.community.internal.social.application.CommunityMembers;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The short transactions of the site's own chat; the rooms themselves live in memory ({@link ChatHub}). */
@Component
class ChatStore {
    private final LiveChatMessageRepository messages;
    private final LiveChatMuteRepository mutes;
    private final CommunityMembers members;

    ChatStore(LiveChatMessageRepository messages, LiveChatMuteRepository mutes, CommunityMembers members) {
        this.messages = messages;
        this.mutes = mutes;
        this.members = members;
    }

    /** A message as stored, with whether it is hidden. */
    record Stored(
            ChatMessage message,
            boolean hidden
    ) {
    }

    /** The newest messages of a room that are on show, oldest first. */
    @Transactional(readOnly = true)
    public List<ChatMessage> newest(ChatRoomKey room, int size) {
        var rows = new ArrayList<>(messages.newest(room.key(), PageRequest.of(0, size)));
        Collections.reverse(rows);
        return views(rows).stream().map(Stored::message).toList();
    }

    /** Messages of a room written after {@code since}, hidden ones included, oldest first. */
    @Transactional(readOnly = true)
    public List<Stored> since(ChatRoomKey room, Instant since) {
        return views(messages.since(room.key(), since));
    }

    /** Rooms written in after {@code since}, hidden messages counted too. */
    @Transactional(readOnly = true)
    public List<RoomActivity> writtenIn(Instant since) {
        return messages.writtenIn(since);
    }

    @Transactional(readOnly = true)
    public List<UUID> hiddenSince(ChatRoomKey room, Instant since) {
        return messages.hiddenSince(room.key(), since);
    }

    /** When the account may write again, if a moderator stopped it until a time still ahead. */
    @Transactional(readOnly = true)
    public Optional<Instant> mutedUntil(String actor, Instant now) {
        return mutes.findById(actor).map(LiveChatMute::getMutedUntil).filter(until -> until.isAfter(now));
    }

    /** What the account wrote after {@code since}, newest first. */
    @Transactional(readOnly = true)
    public List<LiveChatMessageRecord> writtenSince(String actor, Instant since) {
        return messages.writtenSince(actor, since);
    }

    @Transactional
    public ChatMessage write(ChatRoomKey room, CommunityActor actor, String text, Instant now) {
        var row = new LiveChatMessageRecord();
        row.setId(UUID.randomUUID());
        row.setRoom(room.key());
        row.setActor(actor.key());
        row.setAuthorName(actor.name().strip().isEmpty() ? "Member" : limit(actor.name().strip(), 200));
        row.setBody(text);
        row.setCreatedAt(now);
        messages.saveAndFlush(row);
        return views(List.of(row)).getFirst().message();
    }

    /** A message of the site's chat, if any, with the room and writer it belongs to. */
    @Transactional(readOnly = true)
    public Optional<LiveChatMessageRecord> find(UUID id) {
        return messages.findById(id);
    }

    /** Hides a message or shows it again; returns false when nothing changed. */
    @Transactional
    public boolean hide(UUID id, boolean hidden, String by, Instant now) {
        var row = messages.findById(id).orElse(null);
        if (row == null || (row.getHiddenAt() != null) == hidden) {
            return false;
        }
        row.setHiddenAt(hidden ? now : null);
        row.setHiddenBy(hidden ? by : null);
        return true;
    }

    /** Stops the account from writing until a time, or lets it write again with {@code until} null. */
    @Transactional
    public void mute(String actor, @Nullable Instant until, @Nullable String reason, String by, Instant now) {
        if (until == null) {
            mutes.deleteById(actor);
            return;
        }
        var row = mutes.findById(actor).orElseGet(LiveChatMute::new);
        row.setActor(actor);
        row.setMutedUntil(until);
        row.setReason(reason);
        row.setCreatedAt(now);
        row.setCreatedBy(by);
        mutes.save(row);
    }

    /** Moderator's view: the newest messages of a room, hidden ones included, oldest first. */
    @Transactional(readOnly = true)
    public List<ModeratedMessage> moderated(ChatRoomKey room, Instant since, Instant now) {
        var rows = messages.since(room.key(), since);
        var views = views(rows);
        var muted = mutes.findAllById(rows.stream().map(LiveChatMessageRecord::getActor).distinct().toList());
        var result = new ArrayList<ModeratedMessage>();
        for (int index = 0; index < rows.size(); index++) {
            var row = rows.get(index);
            var until = muted.stream().filter(mute -> mute.getActor().equals(row.getActor()))
                    .map(LiveChatMute::getMutedUntil).filter(time -> time.isAfter(now)).findFirst().orElse(null);
            result.add(new ModeratedMessage(views.get(index).message(), row.getHiddenAt(), until));
        }
        return result;
    }

    private List<Stored> views(List<LiveChatMessageRecord> rows) {
        var authors = members.authors(rows.stream().map(LiveChatMessageRecord::getActor).distinct().toList());
        return rows.stream().map(row -> {
            var author = authors.get(row.getActor());
            var message = new ChatMessage(row.getId().toString(), ChatSource.SITE, row.getAuthorName(), null,
                    author == null ? null : author.id(), author == null ? null : author.profileKey(), Set.of(),
                    row.getBody(), row.getCreatedAt(), null);
            return new Stored(message, row.getHiddenAt() != null);
        }).toList();
    }

    private static String limit(String value, int max) {
        return value.codePointCount(0, value.length()) <= max
                ? value
                : value.substring(0, value.offsetByCodePoints(0, max));
    }
}
