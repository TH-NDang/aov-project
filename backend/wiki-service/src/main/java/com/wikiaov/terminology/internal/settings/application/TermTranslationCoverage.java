package com.wikiaov.terminology.internal.settings.application;

import com.wikiaov.platform.TranslationCoverage;
import com.wikiaov.platform.TranslationCoverage.Area;
import com.wikiaov.platform.TranslationCoverage.Entry;
import com.wikiaov.platform.TranslationCoverage.Texts;
import com.wikiaov.platform.TranslationCoverageSource;
import com.wikiaov.terminology.internal.settings.persistence.ReferenceTranslationRepository;
import com.wikiaov.terminology.internal.settings.persistence.ReferenceTranslationRepository.EntryText;
import com.wikiaov.terminology.internal.slug.application.TermSlugs;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The translation coverage of glossary terms, in the glossary's order. Settings have no revisions: what is saved is
 * what readers see, so a term is named by its reference key and has no revision.
 */
@Service
@Transactional(readOnly = true)
public class TermTranslationCoverage implements TranslationCoverageSource {
    private final ReferenceTranslationRepository translations;

    public TermTranslationCoverage(ReferenceTranslationRepository translations) {
        this.translations = translations;
    }

    @Override
    public List<Entry> translationCoverage() {
        var texts = new LinkedHashMap<String, Texts>();
        var firsts = new LinkedHashMap<String, EntryText>();
        for (var row : translations.texts(TermSlugs.TERM_KIND)) {
            firsts.putIfAbsent(row.getReferenceKey(), row);
            texts.computeIfAbsent(row.getReferenceKey(), ignored -> TranslationCoverage.texts("name", "description"))
                    .put(row.getLocale(), "name", row.getName())
                    .put(row.getLocale(), "description", row.getDescription());
        }

        var entries = new ArrayList<Entry>(texts.size());
        texts.forEach((key, term) -> entries.add(new Entry(Area.TERM, firsts.get(key).getEntryId(), key, null,
                term.name("name", key), null, term.fields())));
        return entries;
    }
}
