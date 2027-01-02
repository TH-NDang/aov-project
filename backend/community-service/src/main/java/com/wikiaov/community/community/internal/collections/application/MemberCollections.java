package com.wikiaov.community.community.internal.collections.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageErrorCode;
import com.wikiaov.community.community.internal.application.PageViews.MemberCard;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionChoice;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionChoices;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionView;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CoverTile;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.ItemCounts;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.ItemView;
import com.wikiaov.community.community.internal.collections.domain.CollectionStatus;
import com.wikiaov.community.community.internal.collections.domain.ItemKind;
import com.wikiaov.community.community.internal.collections.domain.ItemOrder;
import com.wikiaov.community.community.internal.collections.persistence.CollectionItem;
import com.wikiaov.community.community.internal.collections.persistence.CollectionItemRepository;
import com.wikiaov.community.community.internal.collections.persistence.CollectionItemRepository.ItemFace;
import com.wikiaov.community.community.internal.collections.persistence.MemberCollection;
import com.wikiaov.community.community.internal.collections.persistence.MemberCollectionRepository;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.application.CommunityMembers;
import com.wikiaov.community.community.internal.social.application.PageCommunity;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityReport;
import com.wikiaov.community.community.internal.social.persistence.CommunityReportRepository;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.CompetitionAssets;
import java.time.Instant;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Collections on member pages (ADR-107). A member gathers posts of their own, linked videos and linked pictures under a
 * title, in an order of their choosing, for everybody or for themselves. A collection follows the member page it stands on:
 * while that page is hidden, so are its collections.
 */
@Service
@Transactional
public class MemberCollections {
    /** Collections an account may have. */
    static final int MAX_COLLECTIONS = 50;
    /** Items a collection may hold. */
    static final int MAX_ITEMS = 200;
    /** Items a cover is drawn from. */
    private static final int COVER_TILES = 4;

    private final MemberCollectionRepository collections;
    private final CollectionItemRepository items;
    private final CommunityPostRepository posts;
    private final CommunityReportRepository reports;
    private final CommunityMembers members;
    private final PageCommunity community;
    private final CompetitionAssets assets;

    public MemberCollections(MemberCollectionRepository collections, CollectionItemRepository items,
            CommunityPostRepository posts, CommunityReportRepository reports, CommunityMembers members,
            PageCommunity community, CompetitionAssets assets) {
        this.collections = collections;
        this.items = items;
        this.posts = posts;
        this.reports = reports;
        this.members = members;
        this.community = community;
        this.assets = assets;
    }

    /**
     * The collections of a member, the one changed last first: those everybody sees, or all of them when the member reads
     * their own, also while their page is hidden.
     */
    @Transactional(readOnly = true)
    public PageSlice<CollectionView> ofMember(UUID memberId, int page, int size, boolean personal) {
        var reader = personal ? CommunityActor.require() : null;
        var owner = members.shown(memberId, reader).getActor();
        boolean own = reader != null && reader.key().equals(owner);

        var paging = PageProfiles.paging(page, size);
        var rows = own
                ? collections.findByActorOrderByUpdatedAtDescIdAsc(owner, paging)
                : collections.onShow(owner, paging);
        var faces = faces(rows.map(MemberCollection::getId).getContent(), own);
        var card = members.card(owner);

        return PageSlice.from(rows.map(row -> view(row, own, card, faces.getOrDefault(row.getId(), List.of()))));
    }

    /** One collection; its owner also reads one that nobody else sees. */
    @Transactional(readOnly = true)
    public CollectionView one(UUID id, boolean personal) {
        var reader = personal ? CommunityActor.require() : null;
        return view(readable(id, reader), reader);
    }

    /** What a collection holds, in its owner's order; {@code kind} null keeps every kind. */
    @Transactional(readOnly = true)
    public PageSlice<ItemView> items(UUID id, @Nullable ItemKind kind, int page, int size, boolean personal) {
        var reader = personal ? CommunityActor.require() : null;
        var row = readable(id, reader);

        var all = items.faces(List.of(id), owns(row, reader)).stream()
                .filter(face -> kind == null || kindOf(face) == kind).toList();
        var shown = all.stream().skip((long) page * size).limit(size).toList();
        var held = community.shown(shown.stream().map(ItemFace::getPostId).filter(Objects::nonNull).toList(), reader);

        return new PageSlice<>(shown.stream().map(face -> new ItemView(face.getId(), kindOf(face),
                face.getPostId() == null ? null : held.get(face.getPostId()), face.getUrl(), face.getCaption(),
                face.getAddedAt())).toList(), page, size, all.size());
    }

    /** The reader's own collections to put something in, with those that hold {@code postId} marked. */
    @Transactional(readOnly = true)
    public CollectionChoices choices(@Nullable UUID postId) {
        var actor = CommunityActor.require();
        var rows = collections.findByActorOrderByUpdatedAtDescIdAsc(actor.key());
        var holding = postId == null ? List.<UUID>of() : items.holding(actor.key(), postId);
        var faces = faces(rows.stream().map(MemberCollection::getId).toList(), true);

        return new CollectionChoices(rows.stream().map(row -> new CollectionChoice(row.getId(), row.getTitle(),
                row.getStatus(), faces.getOrDefault(row.getId(), List.of()).size(), holding.contains(row.getId())))
                .toList());
    }

    /** Starts a collection; the account gets its member page with it if it has none yet. */
    public CollectionView create(CollectionCommand command) {
        var actor = CommunityActor.require();
        if (collections.countByActor(actor.key()) >= MAX_COLLECTIONS) {
            throw full("An account has at most " + MAX_COLLECTIONS + " collections.");
        }

        members.enlist(actor);
        var row = collections.saveAndFlush(MemberCollection.start(actor.key(), command.title().strip(),
                words(command.description()), command.open()));

        return view(row, actor);
    }

    public CollectionView change(UUID id, CollectionCommand command) {
        var actor = CommunityActor.require();
        var row = own(id, actor);
        PageAccess.version(row.getVersion(), command.version());

        row.describe(command.title().strip(), words(command.description()), command.open());
        collections.saveAndFlush(row);

        return view(row, actor);
    }

    /** Deletes a collection; the posts it held stay where they are. */
    public void delete(UUID id) {
        collections.delete(own(id, CommunityActor.require()));
    }

    /** Puts something at the end of a collection. What it already holds stays where it is and is answered again. */
    public ItemView add(UUID id, ItemCommand command) {
        var actor = CommunityActor.require();
        var link = command.postId() == null ? link(command) : null;
        var row = own(id, actor);

        CollectionItem held;
        if (link == null) {
            gathers(posts.findById(command.postId()).orElseThrow(PageAccess::missing), actor);
            held = items.findByCollectionIdAndPostId(id, command.postId()).orElse(null);
        } else {
            held = items.findByCollectionIdAndUrl(id, link).orElse(null);
        }

        if (held == null) {
            var order = items.findByCollectionIdOrderByPositionAscIdAsc(id);
            if (order.size() >= MAX_ITEMS) {
                throw full("A collection holds at most " + MAX_ITEMS + " items.");
            }
            int last = order.isEmpty() ? 0 : order.getLast().getPosition() + 1;
            held = items.saveAndFlush(link == null
                    ? CollectionItem.ofPost(id, command.postId(), last)
                    : CollectionItem.ofLink(id, command.kind(), link, words(command.caption()), last));
            row.touch();
        }

        return item(held, actor);
    }

    /** Gives a linked video or picture another line of its own; a post keeps the words it was written with. */
    public ItemView describe(UUID id, UUID itemId, @Nullable String caption) {
        var actor = CommunityActor.require();
        var row = own(id, actor);
        var held = items.findByIdAndCollectionId(itemId, id).orElseThrow(PageAccess::missing);
        if (held.getPostId() != null) {
            throw PageChecks.invalid("A post in a collection keeps its own words.");
        }

        held.caption(words(caption));
        row.touch();

        return item(held, actor);
    }

    /** Moves an item right before another one, or to the end when {@code before} is null. */
    public void move(UUID id, UUID itemId, @Nullable UUID before) {
        var row = own(id, CommunityActor.require());
        var order = items.findByCollectionIdOrderByPositionAscIdAsc(id);
        var byId = order.stream().collect(Collectors.toMap(CollectionItem::getId, Function.identity()));
        if (!byId.containsKey(itemId) || before != null && !byId.containsKey(before)) {
            throw PageAccess.missing();
        }

        var next = ItemOrder.moved(order.stream().map(CollectionItem::getId).toList(), itemId, before);
        for (int position = 0; position < next.size(); position++) {
            byId.get(next.get(position)).moveTo(position);
        }
        row.touch();
    }

    /** Takes an item out of a collection; taking out one that is gone changes nothing. */
    public void takeOut(UUID id, UUID itemId) {
        var row = own(id, CommunityActor.require());
        items.findByIdAndCollectionId(itemId, id).ifPresent(held -> {
            items.delete(held);
            row.touch();
        });
    }

    /** Takes a post out of a collection by the post's own id, as the post's menu does. */
    public void takeOutPost(UUID id, UUID postId) {
        var row = own(id, CommunityActor.require());
        items.findByCollectionIdAndPostId(id, postId).ifPresent(held -> {
            items.delete(held);
            row.touch();
        });
    }

    /** Reports a collection on show to the administrators, who can take it down. */
    public void report(UUID id, String reason) {
        var actor = CommunityActor.require();
        PageChecks.text(reason, PageRules.MAX_NOTE, true);
        readable(id, null);

        var row = new CommunityReport();
        row.setCollectionId(id);
        row.setActor(actor.key());
        row.setReason(reason);
        row.setCreatedAt(Instant.now());
        reports.save(row);
    }

    /**
     * Whether a member may gather a post: one they wrote as themselves, drafts included, which others see once it is
     * published. This is the one place that keeps other people's posts out.
     */
    private static void gathers(CommunityPost post, CommunityActor actor) {
        if (post.getPageId() != null || !post.getActor().equals(actor.key())) {
            throw PageAccess.forbidden();
        }
    }

    /** The checked link of a video or a picture. */
    private String link(ItemCommand command) {
        if (command.kind() == null || command.kind() == ItemKind.POST) {
            throw PageChecks.invalid("Name a post, or the kind and link of a video or a picture.");
        }
        PageChecks.text(command.url(), PageRules.MAX_URL, true);
        String link = command.url().strip();
        PageChecks.url(link);
        if (command.kind() == ItemKind.IMAGE) {
            assets.acquire(link);
        }
        return link;
    }

    private static @Nullable String words(@Nullable String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private static ApiException full(String detail) {
        return new ApiException(PageErrorCode.COLLECTION_FULL, detail);
    }

    /** The collection locked for a change by its owner; for anybody else it is missing. */
    private MemberCollection own(UUID id, CommunityActor actor) {
        return collections.lock(id).filter(row -> owns(row, actor)).orElseThrow(PageAccess::missing);
    }

    /** The collection as the reader, null for a guest, may see it: a public one of a member on show, or their own. */
    private MemberCollection readable(UUID id, @Nullable CommunityActor reader) {
        var row = collections.findById(id).orElseThrow(PageAccess::missing);
        if (!owns(row, reader)
                && (row.getStatus() != CollectionStatus.PUBLIC || members.author(row.getActor()) == null)) {
            throw PageAccess.missing();
        }
        return row;
    }

    private static boolean owns(MemberCollection row, @Nullable CommunityActor reader) {
        return reader != null && reader.key().equals(row.getActor());
    }

    private Map<UUID, List<ItemFace>> faces(Collection<UUID> ids, boolean drafts) {
        return ids.isEmpty()
                ? Map.of()
                : items.faces(new HashSet<>(ids), drafts).stream()
                        .collect(Collectors.groupingBy(ItemFace::getCollectionId));
    }

    private CollectionView view(MemberCollection row, @Nullable CommunityActor reader) {
        boolean own = owns(row, reader);
        return view(row, own, members.card(row.getActor()), items.faces(List.of(row.getId()), own));
    }

    private static CollectionView view(MemberCollection row, boolean own, MemberCard owner, List<ItemFace> held) {
        var counts = held.stream().collect(Collectors.groupingBy(MemberCollections::kindOf, Collectors.counting()));
        return new CollectionView(row.getId(), row.getVersion(), row.getTitle(), row.getDescription(), row.getStatus(),
                own, owner,
                new ItemCounts(counts.getOrDefault(ItemKind.POST, 0L), counts.getOrDefault(ItemKind.VIDEO, 0L),
                        counts.getOrDefault(ItemKind.IMAGE, 0L)),
                held.stream().limit(COVER_TILES).map(MemberCollections::tile).toList(), row.getCreatedAt(),
                row.getUpdatedAt());
    }

    private ItemView item(CollectionItem held, CommunityActor actor) {
        var post = held.getPostId() == null
                ? null
                : community.shown(List.of(held.getPostId()), actor).get(held.getPostId());
        var kind = post == null
                ? held.getKind()
                : ItemKind.ofPost(post.post().kind(), post.post().videoUrl(), post.post().imageUrls());
        return new ItemView(held.getId(), kind, post, held.getUrl(), held.getCaption(), held.getAddedAt());
    }

    private static ItemKind kindOf(ItemFace face) {
        return face.getPostId() == null
                ? face.getKind()
                : ItemKind.ofPost(face.getPostKind(), face.getVideoUrl(), face.getImageUrls());
    }

    /** A post lends its cover the first picture it has, then its video, then its headline or first words. */
    private static CoverTile tile(ItemFace face) {
        var kind = kindOf(face);
        if (face.getPostId() == null) {
            return kind == ItemKind.IMAGE
                    ? new CoverTile(kind, face.getUrl(), null, face.getCaption())
                    : new CoverTile(kind, null, face.getUrl(), face.getCaption());
        }

        var pictures = face.getImageUrls();
        String words = face.getTitle() == null ? face.getWords() : face.getTitle();
        return new CoverTile(kind, pictures == null || pictures.isEmpty() ? null : pictures.getFirst(),
                face.getVideoUrl(), words);
    }
}
