package com.wikiaov.item.internal.catalog.application;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.item.internal.application.ItemCommands;
import com.wikiaov.item.internal.catalog.persistence.ItemIdentityRepository;
import com.wikiaov.item.internal.catalog.persistence.ItemRecipeLockRepository;
import com.wikiaov.item.internal.catalog.persistence.ItemRevisionRepository;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemIdentity;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemRecipeLock;
import com.wikiaov.item.internal.catalog.persistence.entity.ItemRevision;
import com.wikiaov.item.internal.domain.ItemContent;
import com.wikiaov.item.internal.slug.application.ItemSlugs;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchDataReviews;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.RevisionState;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ItemCatalogWorkflowTest {
    private final ItemIdentityRepository identities = mock(ItemIdentityRepository.class);
    private final ItemRevisionRepository revisions = mock(ItemRevisionRepository.class);
    private final ItemRecipeLockRepository recipeLock = mock(ItemRecipeLockRepository.class);
    private final ItemCatalogQueries queries = mock(ItemCatalogQueries.class);
    private final ItemRevisionContent content = mock(ItemRevisionContent.class);
    private final ItemContentRules rules = mock(ItemContentRules.class);
    private final ItemCatalog catalog = new ItemCatalog(mock(PatchDataReviews.class), identities, revisions,
            mock(GameplayContexts.class), mock(CurrentActor.class), mock(AuditLog.class), Clock.systemUTC(),
            recipeLock, queries, content, rules, mock(ItemSlugs.class));

    @Test
    void locksRecipeGraphBeforeIdentityAndChecksVersionBeforeContentValidation() {
        UUID id = UUID.randomUUID();
        UUID revisionId = UUID.randomUUID();
        var owner = new ItemIdentity();
        owner.setId(id);
        var revision = new ItemRevision();
        revision.setId(revisionId);
        revision.setOwnerId(id);
        revision.setState(RevisionState.DRAFT);
        revision.setVersion(2);
        when(recipeLock.lockGraph()).thenReturn(Optional.of(new ItemRecipeLock()));
        when(identities.lockById(id)).thenReturn(Optional.of(owner));
        when(queries.revision(id, revisionId)).thenReturn(revision);

        assertThatThrownBy(() -> catalog.update(id, revisionId,
                new ItemCommands.Update(1L, mock(ItemContent.class), "note", null)))
                .isInstanceOf(ApiException.class).hasMessage("The draft has changed.");

        var order = inOrder(recipeLock, identities, queries);
        order.verify(recipeLock).lockGraph();
        order.verify(identities).lockById(id);
        order.verify(queries).revision(id, revisionId);
        verifyNoInteractions(rules, content, revisions);
    }
}
