package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.collections.application.CollectionCommand;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionChoices;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.CollectionView;
import com.wikiaov.community.community.internal.collections.application.CollectionViews.ItemView;
import com.wikiaov.community.community.internal.collections.application.ItemCommand;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Tag(name = "collections")
public interface CollectionApi {

    /** The line under a linked video or picture; null or blank for none. */
    record ItemWords(
            @Nullable @Size(max = ItemCommand.MAX_CAPTION) String caption
    ) {
    }

    /** Where an item goes: right before {@code before}, or to the end when that is null. */
    record ItemMove(
            @Nullable UUID before
    ) {
    }

    /** Why a collection should be taken down. */
    record CollectionReport(
            String reason
    ) {
    }

    @Operation(operationId = "collectionApi_ofMember", summary = "The collections of a member", description = "Public (ADR-107). Those everybody sees, without the empty ones, the one changed last first, each with the first four items for its cover. A hidden member page answers `PAGE_NOT_FOUND`.")
    PageSlice<CollectionView> ofMember(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "collectionApi_myOfMember", summary = "The collections of a member, as the account sees them", description = "The member reading their own page also gets those only they see.")
    PageSlice<CollectionView> myOfMember(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "collectionApi_one", summary = "A collection", description = "Public. One that is private or taken down, or whose owner hides their member page, answers `PAGE_NOT_FOUND`.")
    CollectionView one(UUID id);

    @Operation(operationId = "collectionApi_myOne", summary = "A collection as the account sees it", description = "The owner also reads one that nobody else sees.")
    CollectionView myOne(UUID id);

    @Operation(operationId = "collectionApi_items", summary = "What a collection holds", description = "Public. In the owner's order. `kind` is `posts`, `videos` or `images`, by what an item is to its reader: a post with a video is a video. Each item has either `post`, as the feed shows it, or `url`. Posts that are not on show are left out. `liked` is always false.")
    PageSlice<ItemView> items(UUID id, @Nullable String kind, @Min(0) int page,
            @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "collectionApi_myItems", summary = "What a collection holds, with the account's likes", description = "The owner also gets their own drafts.")
    PageSlice<ItemView> myItems(UUID id, @Nullable String kind, @Min(0) int page,
            @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "collectionApi_choices", summary = "The reader's collections to put something in", description = "All of them, at most 50. `post` marks those that hold it with `holds`.")
    CollectionChoices choices(@Nullable UUID post);

    @Operation(operationId = "collectionApi_create", summary = "Start a collection", description = "`open` shows it to everybody. An account has at most 50; past that the answer is `COLLECTION_FULL`. Gives the account a member page first when it has none.")
    CollectionView create(@Valid CollectionCommand body);

    @Operation(operationId = "collectionApi_change", summary = "Change what a collection is called and who sees it", description = "One taken down after a report stays down whatever `open` says.")
    CollectionView change(UUID id, @Valid CollectionCommand body);

    @Operation(operationId = "collectionApi_delete", summary = "Delete a collection", description = "The posts it held stay where they are.")
    void delete(UUID id);

    @Operation(operationId = "collectionApi_add", summary = "Put something in a collection", description = "A post the reader wrote as themselves by `postId`, or the link of a video or a picture by `kind` and `url`. It goes to the end; what the collection already holds is answered as it stands. A collection holds at most 200 items; past that the answer is `COLLECTION_FULL`.")
    ItemView add(UUID id, @Valid ItemCommand body);

    @Operation(operationId = "collectionApi_describe", summary = "Change the line under a linked video or picture")
    ItemView describe(UUID id, UUID itemId, @Valid ItemWords body);

    @Operation(operationId = "collectionApi_move", summary = "Move an item of a collection", description = "The first four items make the cover.")
    void move(UUID id, UUID itemId, ItemMove body);

    @Operation(operationId = "collectionApi_takeOut", summary = "Take an item out of a collection", description = "Repeats change nothing.")
    void takeOut(UUID id, UUID itemId);

    @Operation(operationId = "collectionApi_takeOutPost", summary = "Take a post out of a collection", description = "By the id of the post. Repeats change nothing.")
    void takeOutPost(UUID id, UUID postId);

    @Operation(operationId = "collectionApi_report", summary = "Report a collection", description = "Goes to the administrators' review queue.")
    void report(UUID id, CollectionReport body);
}
