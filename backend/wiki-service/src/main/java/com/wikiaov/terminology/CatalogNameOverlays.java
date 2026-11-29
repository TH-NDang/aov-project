package com.wikiaov.terminology;

import java.util.Map;
import java.util.UUID;

/**
 * The names editors lay over a catalog entry's own names in the reference settings, such as the English names of the
 * Challenger Skills that V088 stored. A catalog reads them for its own entries, for example to give an entry an
 * English slug while its published content has no English name yet; terminology never reads the catalogs.
 */
public interface CatalogNameOverlays {
    /**
     * The overlay name in {@code locale} of every entry of {@code kind} that has one, by the entry's id. An entry
     * whose reference key is not an id, or whose name is blank, is left out.
     *
     * @param kind a catalog kind of the reference settings: {@code item}, {@code arcana}, {@code spell} or
     *             {@code enchantment}
     */
    Map<UUID, String> names(String kind, String locale);
}
