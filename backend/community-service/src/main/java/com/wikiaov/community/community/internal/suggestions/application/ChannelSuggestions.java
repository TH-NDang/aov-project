package com.wikiaov.community.community.internal.suggestions.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.channels.domain.ChannelAddress;
import com.wikiaov.community.community.internal.channels.domain.ChannelLinks;
import com.wikiaov.community.community.internal.domain.ClaimStatus;
import com.wikiaov.community.community.internal.domain.NotificationKind;
import com.wikiaov.community.community.internal.domain.PageAuditAction;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.domain.PageContent.Link;
import com.wikiaov.community.community.internal.domain.PageContent.Source;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.social.application.PageNotifications;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Decision;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.NewPage;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Suggestion;
import com.wikiaov.community.community.internal.suggestions.domain.SuggestedPerson;
import com.wikiaov.community.community.internal.suggestions.persistence.ChannelSuggestion;
import com.wikiaov.community.community.internal.suggestions.persistence.ChannelSuggestionRepository;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * YouTube channels readers suggest: another one for a page of the site, or the one of a person the site has no page of
 * yet. An administrator answers; a yes puts the channel on the page, or makes the page, at once (ADR-109).
 */
@Service
@Transactional
public class ChannelSuggestions {
    /** Suggestions an account may have waiting, so that nobody can fill the queue alone. */
    static final int MAX_WAITING = 10;
    private final ChannelSuggestionRepository suggestions;
    private final ListedChannels listed;
    private final PageAccess access;
    private final PageProfiles profiles;
    private final PageNotifications notifications;

    ChannelSuggestions(ChannelSuggestionRepository suggestions, ListedChannels listed, PageAccess access,
            PageProfiles profiles, PageNotifications notifications) {
        this.suggestions = suggestions;
        this.listed = listed;
        this.access = access;
        this.profiles = profiles;
        this.notifications = notifications;
    }

    /** Suggests a channel for a page of the site. */
    public Suggestion suggest(UUID pageId, String url, @Nullable String note) {
        var actor = CommunityActor.require();
        var channel = channelAt(url);
        PageChecks.text(note, PageRules.MAX_NOTE, false);
        var page = access.social(pageId);
        if (ListedChannels.shows(page, channel)) {
            throw alreadyOn(page);
        }

        return send(actor, ChannelSuggestion.forPage(pageId, channel.key(), channel.url(), text(note), actor.key(),
                actor.name(), Instant.now()));
    }

    /** Nominates a person the site has no page of, with their channel. */
    public Suggestion nominate(String name, SuggestedPerson person, @Nullable String country, String url,
            @Nullable String note) {
        var actor = CommunityActor.require();
        var channel = channelAt(url);
        PageChecks.text(name, PageRules.MAX_NAME, true);
        PageChecks.text(country, PageRules.MAX_LABEL, false);
        PageChecks.text(note, PageRules.MAX_NOTE, false);
        if (person == null) {
            throw PageChecks.invalid("Say whether the person is a creator or a player.");
        }
        // A draft is no reason the reader can see, so only the administrator hears about it.
        listed.pagesWith(List.of(channel)).stream().filter(page -> ListedChannels.shows(page, channel)).findFirst()
                .ifPresent(page -> {
                    throw alreadyOn(page);
                });

        return send(actor, ChannelSuggestion.ofPerson(name.strip(), person, text(country), channel.key(),
                channel.url(), text(note), actor.key(), actor.name(), Instant.now()));
    }

    /** What the account suggested, newest first, each with its answer. */
    @Transactional(readOnly = true)
    public List<Suggestion> mine() {
        return suggestions.findByActorOrderByCreatedAtDesc(CommunityActor.require().key()).stream().map(this::view)
                .toList();
    }

    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public PageSlice<Suggestion> waiting(int page, int size) {
        return PageSlice.from(suggestions
                .findByStatusOrderByCreatedAtAsc(ClaimStatus.PENDING, PageProfiles.paging(page, size))
                .map(this::view));
    }

    /** Answers a suggestion, and with it everyone else who waits to hear about the same channel for the same page. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public Suggestion decide(UUID id, Decision decision) {
        var actor = CommunityActor.require();
        PageChecks.text(decision.resolution(), PageRules.MAX_NOTE, !decision.approve());
        var row = suggestions.findById(id).orElseThrow(ChannelSuggestions::missing);
        if (row.getStatus() != ClaimStatus.PENDING) {
            throw new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_ANSWERED,
                    "The suggestion was already answered.");
        }
        var senders = waitingWith(row);

        UUID pageId = row.getPageId();
        if (decision.approve()) {
            pageId = pageId == null
                    ? makePage(row, decision.page())
                    : setChannel(pageId, row, Boolean.TRUE.equals(decision.replace()), actor);
        }
        var pageName = pageId == null ? row.getName() : access.read(pageId).getContent().name();
        for (var sender : senders) {
            sender.answer(decision.approve() ? ClaimStatus.APPROVED : ClaimStatus.REJECTED,
                    text(decision.resolution()), actor.key(), pageId);
            notifications.send(sender.getActor(), pageId,
                    decision.approve()
                            ? NotificationKind.CHANNEL_SUGGESTION_APPROVED
                            : NotificationKind.CHANNEL_SUGGESTION_REJECTED,
                    Map.of(NotificationKind.PAGE_NAME, pageName));
        }
        suggestions.flush();
        return view(row);
    }

    /**
     * Makes the channel the page's own, in its draft and in what readers see: the published links, or those its
     * representatives chose. The rest of the draft stays unpublished.
     */
    private UUID setChannel(UUID pageId, ChannelSuggestion row, boolean replace, CommunityActor actor) {
        var channel = ChannelAddress.ofKey(row.getChannelKey());
        var page = access.lock(pageId);

        page.setContent(page.getContent().withLinks(withLead(page.getContent().links(), channel, replace)));
        var published = page.getPublishedContent();
        if (published != null) {
            page.setPublishedContent(published.withLinks(withLead(published.links(), channel, replace)));
        }
        var presentation = page.getPresentation();
        if (presentation != null) {
            page.setPresentation(presentation.withLinks(withLead(presentation.links(), channel, replace)));
        }
        page.setUpdatedAt(Instant.now());
        access.audit(pageId, actor, PageAuditAction.PAGE_CHANNEL_SET);
        return pageId;
    }

    private static List<Link> withLead(List<Link> links, ChannelAddress channel, boolean replace) {
        var changed = ChannelLinks.withLead(links, channel, replace);
        if (changed.size() > PageRules.MAX_LINKS) {
            throw PageChecks.invalid("Use at most " + PageRules.MAX_LINKS + " links.");
        }
        return changed;
    }

    /** Makes and publishes the page of a nominated person, with the channel as its link and its source. */
    private UUID makePage(ChannelSuggestion row, @Nullable NewPage asked) {
        if (asked == null) {
            throw PageChecks.invalid("A nominated person needs the name and address of their page.");
        }
        var channel = ChannelAddress.ofKey(row.getChannelKey());
        listed.pagesWith(List.of(channel)).stream().findFirst().ifPresent(page -> {
            throw alreadyOn(page);
        });

        var person = row.getPerson();
        var link = new Link("YouTube", channel.url(), true);
        var source = new Source("YouTube", channel.url(), LocalDate.now(ZoneOffset.UTC));
        var content = new PageContent(asked.name(), null, text(asked.country()), null, null, null, List.of(link),
                List.of(source), List.of(), List.of(), List.of(), person.roles(), null);
        var draft = profiles.create(person.kind(), asked.code(), null, content, false);
        return profiles.publish(draft.id(), draft.version()).id();
    }

    private Suggestion send(CommunityActor actor, ChannelSuggestion row) {
        if (waitingWith(row).stream().anyMatch(other -> other.getActor().equals(actor.key()))) {
            throw new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_WAITING,
                    "This account already waits for an answer about the channel.");
        }
        if (suggestions.countByActorAndStatus(actor.key(), ClaimStatus.PENDING) >= MAX_WAITING) {
            throw new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_TOO_MANY,
                    "This account waits for " + MAX_WAITING + " answers already.", Map.of("limit", MAX_WAITING));
        }
        return view(suggestions.saveAndFlush(row));
    }

    /** Everyone who waits to hear about the same channel for the same page, or for a person without one. */
    private List<ChannelSuggestion> waitingWith(ChannelSuggestion row) {
        return row.getPageId() == null
                ? suggestions.findByStatusAndChannelKeyAndPageIdIsNull(ClaimStatus.PENDING, row.getChannelKey())
                : suggestions.findByStatusAndChannelKeyAndPageId(ClaimStatus.PENDING, row.getChannelKey(),
                        row.getPageId());
    }

    private Suggestion view(ChannelSuggestion row) {
        var page = row.getPageId() == null ? null : access.read(row.getPageId());
        return new Suggestion(row.getId(), row.getPageId(), page == null ? null : page.getCode(),
                page == null ? null : page.getKind(),
                page == null ? row.getName() : page.getContent().name(), row.getPerson(), row.getCountry(),
                row.getUrl(), row.getChannelKey(), row.getNote(), row.getActorName(), row.getStatus(),
                row.getResolution(), row.getCreatedAt());
    }

    private static ChannelAddress channelAt(String url) {
        PageChecks.text(url, PageRules.MAX_URL, true);
        return ChannelAddress.of(url).orElseThrow(
                () -> new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_NO_CHANNEL,
                        "The link does not lead to a YouTube channel."));
    }

    private static @Nullable String text(@Nullable String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static ApiException alreadyOn(PageRecord page) {
        return new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_LISTED, "A page already has this channel.",
                Map.of("pageCode", page.getCode(), "pageKind", page.getKind(), "pageName", page.getContent().name()));
    }

    static ApiException missing() {
        return new ApiException(SuggestionErrorCode.CHANNEL_SUGGESTION_NOT_FOUND, "No such suggestion.");
    }
}
