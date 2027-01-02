package com.wikiaov.community.community.internal.collections.application;

import com.wikiaov.community.community.internal.collections.persistence.CollectionItemRepository;
import com.wikiaov.community.tournament.CompetitionReferences;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Pictures gathered in collections keep their managed asset from being retired. */
@Component
public class CollectionReferences implements CompetitionReferences {
    private final CollectionItemRepository items;

    public CollectionReferences(CollectionItemRepository items) {
        this.items = items;
    }

    @Override
    public long identityReferences(Subject subject, UUID id) {
        return 0;
    }

    @Override
    public long mediaReferences(UUID id) {
        return items.countMedia(id.toString());
    }

    @Override
    public List<String> allMediaReferences() {
        return items.allMedia();
    }
}
