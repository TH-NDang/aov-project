package com.wikiaov.community.tournament;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Stable editorial pages describing a competition across seasons. */
public interface CompetitionCircuits {
    Circuit read(UUID pageId, boolean published);

    /**
     * What the published circuit pages among {@code pageIds} say about themselves now. A competition keeps the circuit
     * it was published with; its short name and introduction are read anew, so editing the page does not ask for every
     * season to be published again.
     */
    Map<UUID, About> about(Collection<UUID> pageIds);

    /** The published circuit pages among {@code pageIds}, as they read now, by page id. */
    Map<UUID, Circuit> published(Collection<UUID> pageIds);

    /**
     * {@code introduction} is the first paragraph of the page's biography; {@code coverUrl} is the page's cover, which
     * a season without a cover of its own shows at the top of its page. {@code region} is the region whose league the
     * circuit is, read from the page's country; absent for an international circuit.
     */
    record About(
            @Nullable String shortName,
            @Nullable String introduction,
            @Nullable String coverUrl,
            @Nullable CompetitiveRegion region
    ) {
        public About(@Nullable String shortName, @Nullable String introduction) {
            this(shortName, introduction, null, null);
        }

        public About(@Nullable String shortName, @Nullable String introduction, @Nullable String coverUrl) {
            this(shortName, introduction, coverUrl, null);
        }
    }

    record Circuit(
            UUID id,
            String code,
            String name,
            String logoUrl,
            boolean published,
            @Nullable String shortName,
            @Nullable String introduction,
            @Nullable String coverUrl,
            @Nullable CompetitiveRegion region
    ) {
        public Circuit(UUID id, String code, String name, String logoUrl, boolean published) {
            this(id, code, name, logoUrl, published, null, null, null, null);
        }

        public Circuit(UUID id, String code, String name, String logoUrl, boolean published,
                @Nullable String shortName, @Nullable String introduction) {
            this(id, code, name, logoUrl, published, shortName, introduction, null, null);
        }

        public Circuit(UUID id, String code, String name, String logoUrl, boolean published,
                @Nullable String shortName, @Nullable String introduction, @Nullable String coverUrl) {
            this(id, code, name, logoUrl, published, shortName, introduction, coverUrl, null);
        }

        public Circuit described(About about) {
            return new Circuit(id, code, name, logoUrl, published, about.shortName(), about.introduction(),
                    about.coverUrl(), about.region());
        }
    }
}
