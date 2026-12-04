package com.wikiaov.spell.internal.catalog.application;

import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverage.Area;
import com.wikiaov.platform.TranslationCoverage.Entry;
import com.wikiaov.platform.TranslationCoverage.Texts;
import com.wikiaov.platform.TranslationCoverageSource;
import com.wikiaov.spell.internal.catalog.persistence.SpellRevisionRepository;
import com.wikiaov.spell.internal.catalog.persistence.SpellRevisionRepository.PublishedRevision;
import com.wikiaov.spell.internal.catalog.persistence.SpellTranslationRepository;
import com.wikiaov.spell.internal.catalog.persistence.entity.SpellTranslation;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The translation coverage of spell entries: the texts of each entry's newest published revision, whatever its ruleset. */
@Service
@Transactional(readOnly = true)
public class SpellTranslationCoverage implements TranslationCoverageSource {
    private static final Comparator<PublishedRevision> NEWEST = Comparator
            .comparing(PublishedRevision::getPublishedAt)
            .thenComparingLong(PublishedRevision::getPublicationSequence);

    private final SpellRevisionRepository revisions;
    private final SpellTranslationRepository translations;

    public SpellTranslationCoverage(SpellRevisionRepository revisions, SpellTranslationRepository translations) {
        this.revisions = revisions;
        this.translations = translations;
    }

    @Override
    public List<Entry> translationCoverage() {
        Map<UUID, PublishedRevision> byRevision = revisions.publishedRevisions().stream()
                .collect(Collectors.toMap(PublishedRevision::getOwnerId, revision -> revision,
                        BinaryOperator.maxBy(NEWEST)))
                .values().stream().collect(Collectors.toMap(PublishedRevision::getRevisionId, revision -> revision));

        var texts = new LinkedHashMap<String, Texts>();
        var rows = new LinkedHashMap<String, SpellTranslation>();
        for (var row : translations.findByRevisionIdIn(byRevision.keySet())) {
            String key = row.getRevisionId() + "/" + row.getTargetKey();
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
            entries.add(new Entry(Area.SPELL, revision.getOwnerId(), revision.getCode(),
                    row.getTargetKey().isEmpty() ? null : row.getTargetKey(),
                    entry.name("name", revision.getCode()), revision.getRevisionId(), entry.fields()));
        });
        entries.sort(Comparator.comparing(Entry::ownerCode)
                .thenComparing(entry -> entry.partKey() == null ? "" : entry.partKey()));
        return entries;
    }
}
