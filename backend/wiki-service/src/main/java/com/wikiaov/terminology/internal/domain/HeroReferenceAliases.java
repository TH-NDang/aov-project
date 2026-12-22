package com.wikiaov.terminology.internal.domain;

import com.wikiaov.terminology.internal.domain.ReferenceSettings.Translation;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;

/** Supplemental hero aliases and names never replace canonical localized names or descriptions. */
public final class HeroReferenceAliases {
    private HeroReferenceAliases() {
    }

    public static List<String> merge(List<String> canonical, List<String> supplemental) {
        var unique = new LinkedHashMap<String, String>();
        for (var source : List.of(canonical, supplemental)) {
            for (var alias : source) {
                var value = alias.strip();
                if (!value.isEmpty()) {
                    unique.putIfAbsent(Normalizer.normalize(value, Normalizer.Form.NFC).toLowerCase(Locale.ROOT),
                            value);
                }
            }
        }
        return List.copyOf(unique.values());
    }

    /**
     * The canonical texts with the editors' aliases added. Heroes are written in Vietnamese and English only, so a
     * catalog read in another language gets a fallback text; there the editors' name in the requested language, such
     * as a Taiwanese hero name in Chinese, follows it as its own translation (ADR-037, 19/12/2026). A canonical name or
     * description is never replaced, and no other language is added.
     */
    public static List<Translation> overlay(List<Translation> canonical, List<Translation> supplemental,
            String locale) {
        var aliases = new HashMap<String, List<String>>();
        supplemental.forEach(text -> aliases.put(key(text.locale()), text.aliases()));
        var result = new ArrayList<Translation>();
        canonical.forEach(text -> result.add(new Translation(text.locale(), text.name(),
                merge(text.aliases(), aliases.getOrDefault(key(text.locale()), List.of())), text.description())));
        String wanted = key(locale);
        if (canonical.stream().noneMatch(text -> key(text.locale()).equals(wanted))) {
            supplemental.stream()
                    .filter(text -> key(text.locale()).equals(wanted) && text.name() != null && !text.name().isBlank())
                    .findFirst()
                    .ifPresent(text -> result.add(new Translation(text.locale(), text.name().strip(),
                            merge(List.of(), text.aliases()), "")));
        }
        return List.copyOf(result);
    }

    private static String key(String locale) {
        return locale.toLowerCase(Locale.ROOT);
    }
}
