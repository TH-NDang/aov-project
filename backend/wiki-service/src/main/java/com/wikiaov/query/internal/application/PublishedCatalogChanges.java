package com.wikiaov.query.internal.application;

import com.wikiaov.item.ItemShopQueries.ShopPlace;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.platform.CatalogChangeProvider;
import com.wikiaov.platform.CatalogChanges.Entry;
import com.wikiaov.platform.CatalogChanges.Kind;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

public final class PublishedCatalogChanges {
    private PublishedCatalogChanges() {
    }

    public static List<Map<String, Object>> forVariant(CatalogChangeProvider provider, UUID ruleset, UUID variant,
            String locale,
            List<Map<String, Object>> legacyRemovals) {
        var result = new ArrayList<Map<String, Object>>();
        Map<Object, Map<String, Object>> removed = new HashMap<>();
        for (var event : legacyRemovals) {
            var row = new LinkedHashMap<>(event);
            removed.put(event.get("spellId"), row);
            result.add(row);
        }

        for (var entry : provider.changes(ruleset, variant, locale)) {
            if (!variant.equals(entry.patchVariantId()) || entry.kinds().contains(Kind.DATA_BASELINE)) {
                continue;
            }
            var row = removed.get(entry.ownerId());
            if (row == null || !entry.kinds().equals(List.of(Kind.REMOVED))) {
                row = summary(entry);
                result.add(row);
            }
            if (entry.confirmed() && entry.actualLocale() != null) {
                row.put("summary", entry.summary());
                row.put("actualLocale", entry.actualLocale());
            }
            if (entry.sourceUrl() != null) {
                row.putIfAbsent("sourceUrl", entry.sourceUrl());
            }
        }
        return result;
    }

    /** The rows, each subject with a usable icon carrying it under {@code icon}. */
    static List<Map<String, Object>> withIcons(List<Map<String, Object>> rows, MediaAssets media) {
        var assets = media.findAll(rows.stream().map(PublishedCatalogChanges::iconAssetId).filter(Objects::nonNull)
                .distinct().toList());

        return rows.stream().map(row -> {
            UUID icon = iconAssetId(row);
            var asset = icon == null ? null : assets.get(icon);
            return asset == null || !asset.usable() ? row : withSubject(row, "icon", asset);
        }).toList();
    }

    /** The rows, each subject the shop sells in that patch carrying its places under {@code shopPositions}. */
    static List<Map<String, Object>> withShopPositions(List<Map<String, Object>> rows,
            Map<UUID, List<ShopPlace>> places) {
        return rows.stream().map(row -> {
            var sold = row.get("subject") instanceof Map<?, ?> subject ? places.get(subject.get("id")) : null;
            return sold == null ? row : withSubject(row, "shopPositions", sold);
        }).toList();
    }

    /** A copy of a row whose subject has one more field. */
    private static Map<String, Object> withSubject(Map<String, Object> row, String field, Object value) {
        var subject = new LinkedHashMap<String, Object>();
        ((Map<?, ?>) row.get("subject")).forEach((key, known) -> subject.put((String) key, known));
        subject.put(field, value);
        Map<String, Object> copy = new LinkedHashMap<>(row);
        copy.put("subject", subject);
        return copy;
    }

    private static @Nullable UUID iconAssetId(Map<String, Object> row) {
        return row.get("subject") instanceof Map<?, ?> subject ? (UUID) subject.get("iconAssetId") : null;
    }

    private static Map<String, Object> summary(Entry entry) {
        Map<String, Object> subject = new LinkedHashMap<>();
        subject.put("id", entry.ownerId());
        subject.put("code", entry.code());
        subject.put("displayName", entry.name());
        subject.put("iconAssetId", entry.iconAssetId());

        Map<String, Object> row = new LinkedHashMap<>();
        row.put("domain", entry.domain());
        row.put("subject", subject);
        row.put("changeSetId", entry.id());
        row.put("changeKinds", entry.kinds());
        row.put("patchVariantId", entry.patchVariantId());
        row.put("confirmed", entry.confirmed());
        return row;
    }
}
