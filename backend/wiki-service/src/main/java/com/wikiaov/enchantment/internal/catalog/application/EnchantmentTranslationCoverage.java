package com.wikiaov.enchantment.internal.catalog.application;

import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentRevisionRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.EnchantmentTranslationRepository;
import com.wikiaov.enchantment.internal.catalog.persistence.entity.EnchantmentTranslation;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PublishedRevision;
import com.wikiaov.patch.ReachedPatches;
import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverage.Area;
import com.wikiaov.platform.TranslationCoverage.Entry;
import com.wikiaov.platform.TranslationCoverage.Texts;
import com.wikiaov.platform.TranslationCoverageSource;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The translation coverage of enchantment entries: the texts of the revision readers have now of each entry. */
@Service
@Transactional(readOnly = true)
public class EnchantmentTranslationCoverage implements TranslationCoverageSource {
    private final EnchantmentRevisionRepository revisions;
    private final EnchantmentTranslationRepository translations;
    private final GameplayContexts contexts;
    private final Clock clock;

    public EnchantmentTranslationCoverage(EnchantmentRevisionRepository revisions,
            EnchantmentTranslationRepository translations,
            GameplayContexts contexts, Clock clock) {
        this.revisions = revisions;
        this.translations = translations;
        this.contexts = contexts;
        this.clock = clock;
    }

    @Override
    public List<Entry> translationCoverage() {
        Map<UUID, PublishedRevision> byRevision = ReachedPatches.at(contexts, clock.instant())
                .current(revisions.publishedRevisions()).stream()
                .collect(Collectors.toMap(PublishedRevision::getRevisionId, revision -> revision));

        var texts = new LinkedHashMap<String, Texts>();
        var rows = new LinkedHashMap<String, EnchantmentTranslation>();
        for (var row : translations.findByRevisionIdIn(byRevision.keySet())) {
            String key = row.getRevisionId().toString();
            rows.putIfAbsent(key, row);
            texts.computeIfAbsent(key,
                    ignored -> TranslationCoverage.texts("name", "summary", "description", "effects"))
                    .put(row.getLocale(), "name", row.getName()).put(row.getLocale(), "summary", row.getSummary())
                    .put(row.getLocale(), "description", row.getDescription())
                    .put(row.getLocale(), "effects", TranslationCoverage.effectsText(row.getEffects()));
        }

        var entries = new ArrayList<Entry>(texts.size());
        texts.forEach((key, entry) -> {
            var row = rows.get(key);
            var revision = byRevision.get(row.getRevisionId());
            entries.add(new Entry(Area.ENCHANTMENT, revision.getOwnerId(), revision.getCode(), null,
                    entry.name("name", revision.getCode()), revision.getRevisionId(), entry.fields()));
        });
        entries.sort(Comparator.comparing(Entry::ownerCode)
                .thenComparing(entry -> entry.partKey() == null ? "" : entry.partKey()));
        return entries;
    }
}
