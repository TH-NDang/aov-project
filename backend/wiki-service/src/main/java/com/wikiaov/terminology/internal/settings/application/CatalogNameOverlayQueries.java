package com.wikiaov.terminology.internal.settings.application;

import com.wikiaov.terminology.CatalogNameOverlays;
import com.wikiaov.terminology.internal.settings.persistence.ReferenceTranslationRepository;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads the overlay names of catalog entries from the reference settings for the catalog modules. */
@Service
@Transactional(readOnly = true)
public class CatalogNameOverlayQueries implements CatalogNameOverlays {
    /** A catalog entry's reference key is its id in canonical form. */
    private static final Pattern ENTRY_ID = Pattern
            .compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");

    private final ReferenceTranslationRepository translations;

    public CatalogNameOverlayQueries(ReferenceTranslationRepository translations) {
        this.translations = translations;
    }

    @Override
    public Map<UUID, String> names(String kind, String locale) {
        Map<UUID, String> names = new HashMap<>();
        for (var row : translations.names(kind, locale)) {
            if (row.getName() != null && !row.getName().isBlank()
                    && ENTRY_ID.matcher(row.getReferenceKey()).matches()) {
                names.putIfAbsent(UUID.fromString(row.getReferenceKey()), row.getName().strip());
            }
        }
        return names;
    }
}
