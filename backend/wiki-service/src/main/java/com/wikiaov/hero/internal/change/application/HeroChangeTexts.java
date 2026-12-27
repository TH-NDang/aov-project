package com.wikiaov.hero.internal.change.application;

import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.hero.HeroChangeEntry;
import com.wikiaov.hero.HeroChangeEntry.Line;
import com.wikiaov.hero.HeroChangeEntry.LineText;
import com.wikiaov.hero.HeroChangeEntry.MechanicLine;
import com.wikiaov.hero.HeroChangeEntry.OtherLine;
import com.wikiaov.hero.HeroChangeEntry.Reason;
import com.wikiaov.hero.HeroChangeEntry.SkillLine;
import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.application.response.HeroChangeTextsView;
import com.wikiaov.hero.internal.authoring.application.HeroValidation;
import com.wikiaov.hero.internal.change.persistence.HeroChangeTextRepository;
import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeText;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.CatalogAggregates;
import com.wikiaov.platform.CatalogLocales;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The words of recorded hero changes in the languages beside Vietnamese (ADR-094). Patch notes are recorded in
 * Vietnamese; a translation belongs to the sentence, not to its place, and a sentence without one stays Vietnamese.
 */
@Service
@Transactional(readOnly = true)
public class HeroChangeTexts {
    private final HeroChangeTextRepository texts;
    private final AuditLog audit;
    private final CurrentActor actors;
    private final Clock clock;

    public HeroChangeTexts(HeroChangeTextRepository texts, AuditLog audit, CurrentActor actors, Clock clock) {
        this.texts = texts;
        this.audit = audit;
        this.actors = actors;
        this.clock = clock;
    }

    /** Writes, replaces or removes what sentences say in one of the readers' languages other than Vietnamese. */
    @Transactional
    @PreAuthorize("hasAuthority('patch:write')")
    public HeroChangeTextsView write(String locale, HeroChangeTextsCommand input) {
        if (CatalogLocales.DEFAULT.equals(locale) || !CatalogLocales.READER_LOCALES.contains(locale)) {
            throw HeroValidation.invalid("Translations are written in the readers' locales other than vi-VN.");
        }
        var wanted = new LinkedHashMap<String, HeroChangeTextsCommand.ChangeText>();
        for (var item : input.texts()) {
            if (wanted.put(HeroChangeText.digest(item.source()), item) != null) {
                throw HeroValidation.invalid("A sentence may appear only once in a list of translations.");
            }
        }

        var actor = actors.require();
        var at = clock.instant();
        var stored = texts.findByLocaleInAndDigestIn(List.of(locale), wanted.keySet()).stream()
                .collect(Collectors.toMap(HeroChangeText::getDigest, Function.identity()));
        var written = new ArrayList<HeroChangeText>();
        var removed = new ArrayList<HeroChangeText>();
        for (var item : wanted.entrySet()) {
            var current = stored.get(item.getKey());
            String text = item.getValue().text() == null ? "" : item.getValue().text().strip();
            if (text.isEmpty()) {
                if (current != null) {
                    removed.add(current);
                }
            } else if (current == null) {
                written.add(HeroChangeText.write(locale, item.getValue().source(), text, at, actor.issuer(),
                        actor.subject()));
            } else if (!text.equals(current.getText())) {
                current.rewrite(text, at, actor.issuer(), actor.subject());
                written.add(current);
            }
        }

        if (!written.isEmpty() || !removed.isEmpty()) {
            try {
                texts.saveAll(written);
                texts.deleteAll(removed);
                texts.flush();
            } catch (DataIntegrityViolationException e) {
                throw new ApiException(HeroErrorCode.HERO_PATCH_CHANGE_CONFLICT,
                        "Someone else translated the same sentences at the same time.");
            }
            audit.record(new AuditEntry(actor, "HERO_CHANGE_TEXTS_WRITTEN", CatalogAggregates.HERO_CHANGE_TEXT,
                    UUID.nameUUIDFromBytes(("hero-change-text/" + locale).getBytes(StandardCharsets.UTF_8)), null, null,
                    null, null, Map.of("locale", locale, "written", written.size(), "removed", removed.size())));
        }
        return new HeroChangeTextsView(written.size(), removed.size(),
                wanted.size() - written.size() - removed.size());
    }

    /**
     * The entries as a reader of the locale gets them: a Vietnamese summary or reason in the reader's words where they
     * are written, and each line with what its own words say beside them. English stands in for a locale without a
     * translation, as in the rest of the catalog.
     */
    List<HeroChangeEntry> inLocale(List<HeroChangeEntry> entries, String locale) {
        if (CatalogLocales.DEFAULT.equals(locale) || entries.isEmpty()) {
            return entries;
        }
        var told = told(entries.stream().flatMap(HeroChangeTexts::sources).collect(Collectors.toSet()), locale);
        return told.isEmpty() ? entries : entries.stream().map(entry -> translated(entry, told)).toList();
    }

    private Map<String, HeroChangeText> told(Collection<String> sources, String locale) {
        if (sources.isEmpty()) {
            return Map.of();
        }
        var locales = CatalogLocales.fallbackOrder(locale).stream()
                .filter(value -> !value.equals(CatalogLocales.DEFAULT)).toList();
        var digests = sources.stream().collect(Collectors.toMap(Function.identity(), HeroChangeText::digest));
        var byDigest = texts.findByLocaleInAndDigestIn(locales, digests.values()).stream()
                .collect(Collectors.groupingBy(HeroChangeText::getDigest));

        var told = new HashMap<String, HeroChangeText>();
        digests.forEach((source, digest) -> {
            var best = CatalogLocales.pick(byDigest.getOrDefault(digest, List.of()), locale, HeroChangeText::getLocale);
            if (best != null) {
                told.put(source, best);
            }
        });
        return told;
    }

    /** Every Vietnamese text of an entry that readers see. */
    private static Stream<String> sources(HeroChangeEntry entry) {
        var reason = entry.reason();
        var own = Stream.of(CatalogLocales.DEFAULT.equals(entry.actualLocale()) ? entry.summary() : null,
                reason != null && CatalogLocales.DEFAULT.equals(reason.locale()) ? reason.text() : null);
        var lines = entry.changes().stream().flatMap(line -> switch (line) {
            case SkillLine item -> Stream.of(item.oldValue(), item.newValue());
            case MechanicLine item -> Stream.of(item.mechanicKey(), item.description());
            case OtherLine item -> Stream.of(item.description());
            default -> Stream.<String>empty();
        });
        return Stream.concat(own, lines).filter(text -> text != null && !text.isBlank());
    }

    private static HeroChangeEntry translated(HeroChangeEntry entry, Map<String, HeroChangeText> told) {
        var summary = CatalogLocales.DEFAULT.equals(entry.actualLocale()) ? told.get(entry.summary()) : null;
        var reason = entry.reason();
        var why = reason != null && CatalogLocales.DEFAULT.equals(reason.locale()) ? told.get(reason.text()) : null;
        return entry.withTexts(summary == null ? entry.actualLocale() : summary.getLocale(),
                summary == null ? entry.summary() : summary.getText(),
                why == null ? reason : new Reason(why.getText(), why.getLocale(), 0),
                entry.changes().stream().map(line -> translated(line, told)).toList());
    }

    private static Line translated(Line line, Map<String, HeroChangeText> told) {
        return switch (line) {
            case SkillLine item -> new SkillLine(item.id(), item.changeKind(), item.sortOrder(), item.type(),
                    item.skillKey(), item.fieldKey(), item.oldValue(), item.newValue(),
                    lineText(null, null, words(told, item.oldValue()), words(told, item.newValue())));
            case MechanicLine item -> new MechanicLine(item.id(), item.changeKind(), item.sortOrder(), item.type(),
                    item.mechanicKey(), item.description(), item.previous(),
                    lineText(words(told, item.mechanicKey()), words(told, item.description()), null, null));
            case OtherLine item -> new OtherLine(item.id(), item.changeKind(), item.sortOrder(), item.type(),
                    item.description(), lineText(null, words(told, item.description()), null, null));
            default -> line;
        };
    }

    private static @Nullable String words(Map<String, HeroChangeText> told, @Nullable String source) {
        var text = source == null ? null : told.get(source);
        return text == null ? null : text.getText();
    }

    private static @Nullable LineText lineText(@Nullable String mechanicKey, @Nullable String description,
            @Nullable String oldValue, @Nullable String newValue) {
        return Stream.of(mechanicKey, description, oldValue, newValue).allMatch(Objects::isNull)
                ? null
                : new LineText(mechanicKey, description, oldValue, newValue);
    }
}
