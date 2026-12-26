package com.wikiaov.gamemode.internal.domain;

import com.wikiaov.platform.CatalogLocales;
import java.lang.reflect.Method;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** Reads the words marked {@link ReaderText} in a mode's documents, and puts another language's words in their place. */
public final class ModeTexts {
    /** More than the texts of the largest guide with every text of a map. */
    private static final int MAX_TRANSLATED = 5000;

    private static final int MAX_LENGTH = 8000;

    /** The components of each record that have words in them; the rest is copied as it is. */
    private static final ClassValue<List<Component>> COMPONENTS = new ClassValue<>() {
        @Override
        protected List<Component> computeValue(Class<?> type) {
            return Arrays.stream(type.getRecordComponents()).map(ModeTexts::component).toList();
        }
    };

    private enum Holds {
        WORDS,
        PARTS,
        NOTHING
    }

    private record Component(
            String name,
            Method accessor,
            Holds holds
    ) {
        @Nullable
        Object of(Record record) {
            try {
                return accessor.invoke(record);
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException("Cannot read " + accessor, e);
            }
        }
    }

    /**
     * One thing of a document with its texts, such as a rule or an item.
     *
     * @param path  where it stands, such as {@code rules[2]}; null for the document's own texts
     * @param code  the code that names it wherever it stands, for things that have one
     * @param name  what it is called: its name or title, else its first text
     * @param texts its texts by their place in it, such as {@code body} or {@code tiers[1].effect}
     */
    public record Part(
            @Nullable String path,
            @Nullable String code,
            String name,
            Map<String, String> texts
    ) {
        /** The place of one of its texts in the document, such as {@code rules[2].body}. */
        public String at(String text) {
            return path == null ? text : path + "." + text;
        }
    }

    private ModeTexts() {
    }

    /** The document as a reader of {@code locale} sees it, without the words beside its texts. */
    public static <C extends Record & TranslatedContent<C>> C inLocale(C content, String locale) {
        var plain = content.withTranslations(Map.of());
        return content.translations().isEmpty() ? plain : replaced(plain, reader(content, locale));
    }

    /**
     * Finds what a text of the document says for a reader of {@code locale}: there, else in English, else in the Wiki's
     * own Vietnamese wording, else as it is.
     */
    public static UnaryOperator<@Nullable String> reader(TranslatedContent<?> content, String locale) {
        var order = CatalogLocales.fallbackOrder(locale);
        return text -> {
            var words = words(content, text);
            for (String each : order) {
                if (each.equals(CatalogLocales.DEFAULT)) {
                    break;
                }
                if (words.containsKey(each)) {
                    return words.get(each);
                }
            }
            var wording = wording(content, text);
            return wording == null ? text : wording;
        };
    }

    /** The language a reader of {@code locale} finds the document in. */
    public static String localeOf(TranslatedContent<?> content, String locale) {
        var words = words(content, content.leadText());
        return CatalogLocales.fallbackOrder(locale).stream()
                .filter(each -> each.equals(CatalogLocales.DEFAULT) || words.containsKey(each)).findFirst()
                .orElse(CatalogLocales.DEFAULT);
    }

    /** The words of a text in the other languages, by locale. */
    public static Map<String, String> words(TranslatedContent<?> content, @Nullable String text) {
        var all = beside(content, text);
        if (!all.containsKey(CatalogLocales.DEFAULT)) {
            return all;
        }
        var others = new LinkedHashMap<>(all);
        others.remove(CatalogLocales.DEFAULT);
        return others;
    }

    /** How the Wiki says a text in Vietnamese, for a text it does not show in the game's own words. */
    public static @Nullable String wording(TranslatedContent<?> content, @Nullable String text) {
        return beside(content, text).get(CatalogLocales.DEFAULT);
    }

    private static Map<String, String> beside(TranslatedContent<?> content, @Nullable String text) {
        return text == null ? Map.of() : content.translations().getOrDefault(text.strip(), Map.of());
    }

    /** The document's own texts and then those of each thing in its lists, in the order readers meet them. */
    public static List<Part> parts(Record content) {
        var parts = new ArrayList<Part>();
        var own = new LinkedHashMap<String, String>();
        for (var component : COMPONENTS.get(content.getClass())) {
            var value = component.of(content);
            if (component.holds() == Holds.PARTS && value instanceof List<?> things) {
                for (int i = 0; i < things.size(); i++) {
                    var texts = new LinkedHashMap<String, String>();
                    collect(things.get(i), "", texts);
                    add(parts, component.name() + "[" + i + "]", code(things.get(i)), texts);
                }
            } else {
                collect(component, value, component.name(), own);
            }
        }
        add(parts, null, null, own);
        return List.copyOf(parts);
    }

    /** The document without the translations of texts it no longer has. */
    public static <C extends Record & TranslatedContent<C>> C withoutLeftovers(C content) {
        Set<String> texts = parts(content).stream().flatMap(part -> part.texts().values().stream())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        if (texts.containsAll(content.translations().keySet())) {
            return content;
        }
        return content.withTranslations(content.translations().entrySet().stream()
                .filter(entry -> texts.contains(entry.getKey()))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue)));
    }

    /** Errors in the shape of the translations; one whose Vietnamese text is gone is no error. */
    public static void validate(ContentChecks checks, TranslatedContent<?> content) {
        checks.size("translations", content.translations().keySet(), MAX_TRANSLATED);
        content.translations().forEach((text, words) -> {
            String at = "translations[" + (text.length() > 60 ? text.substring(0, 60) + "…" : text) + "]";
            words.forEach((locale, translation) -> {
                if (!CatalogLocales.isValid(locale)) {
                    checks.fail(at, "INVALID_LOCALE", "Use a language such as en-US.");
                }
                checks.text(at + "." + locale, translation, MAX_LENGTH, true);
            });
        });
    }

    private static Component component(RecordComponent component) {
        var accessor = component.getAccessor();
        Holds holds = component.isAnnotationPresent(ReaderText.class)
                ? Holds.WORDS
                : hasWords(component.getGenericType()) ? Holds.PARTS : Holds.NOTHING;
        return new Component(component.getName(), accessor, holds);
    }

    /** Whether a value of this type can hold a record with words somewhere in it. */
    private static boolean hasWords(Type type) {
        if (type instanceof ParameterizedType list && list.getRawType() == List.class) {
            return hasWords(list.getActualTypeArguments()[0]);
        }
        return type instanceof Class<?> each && each.isRecord()
                && COMPONENTS.get(each).stream().anyMatch(component -> component.holds() != Holds.NOTHING);
    }

    private static @Nullable String code(@Nullable Object thing) {
        return !(thing instanceof Record record)
                ? null
                : COMPONENTS.get(record.getClass()).stream().filter(component -> component.name().equals("code"))
                        .map(component -> component.of(record)).filter(String.class::isInstance)
                        .map(String.class::cast).findFirst().orElse(null);
    }

    private static void add(List<Part> parts, @Nullable String path, @Nullable String code,
            Map<String, String> texts) {
        if (texts.isEmpty()) {
            return;
        }
        String name = Stream.of("name", "title").map(texts::get).filter(Objects::nonNull).findFirst()
                .orElseGet(() -> texts.values().iterator().next());
        var part = new Part(path, code, name, texts);
        if (path == null) {
            parts.addFirst(part);
        } else {
            parts.add(part);
        }
    }

    private static void collect(Component component, @Nullable Object value, String path, Map<String, String> texts) {
        if (component.holds() == Holds.WORDS && value instanceof String text) {
            if (!text.isBlank()) {
                texts.put(path, text.strip());
            }
        } else if (component.holds() != Holds.NOTHING && value instanceof List<?> values) {
            for (int i = 0; i < values.size(); i++) {
                String at = path + "[" + i + "]";
                if (component.holds() == Holds.WORDS) {
                    collect(component, values.get(i), at, texts);
                } else {
                    collect(values.get(i), at + ".", texts);
                }
            }
        } else if (component.holds() == Holds.PARTS) {
            collect(value, path + ".", texts);
        }
    }

    private static void collect(@Nullable Object thing, String prefix, Map<String, String> texts) {
        if (thing instanceof Record record) {
            for (var component : COMPONENTS.get(record.getClass())) {
                collect(component, component.of(record), prefix + component.name(), texts);
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static <R extends Record> R replaced(R record, UnaryOperator<@Nullable String> words) {
        var type = record.getClass();
        var values = COMPONENTS.get(type).stream()
                .map(component -> replaced(component.holds(), component.of(record), words)).toArray();
        var types = Arrays.stream(type.getRecordComponents()).map(RecordComponent::getType).toArray(Class<?>[]::new);
        try {
            return (R) type.getDeclaredConstructor(types).newInstance(values);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException("Cannot copy " + type, e);
        }
    }

    private static @Nullable Object replaced(Holds holds, @Nullable Object value,
            UnaryOperator<@Nullable String> words) {
        if (holds == Holds.NOTHING || value == null) {
            return value;
        }
        if (value instanceof List<?> values) {
            return values.stream().map(each -> Objects.requireNonNull(replaced(holds, each, words))).toList();
        }
        return value instanceof String text ? words.apply(text) : replaced((Record) value, words);
    }
}
