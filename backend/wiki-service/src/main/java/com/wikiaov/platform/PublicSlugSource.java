package com.wikiaov.platform;

import java.util.List;

/**
 * Module boundary for the public slugs of one catalog kind. Each catalog module implements it for the entries it owns;
 * the {@code query} module joins every implementation into the public slug index.
 */
public interface PublicSlugSource {
    /**
     * The slugs of every public entry of this kind: an entry readers can open, never a draft-only one. Entries without
     * any slug are listed too, so a client can still reach them by code.
     */
    List<PublicSlugs.Entry> publicSlugs();
}
