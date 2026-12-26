package com.wikiaov.gamemode.internal.domain;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Finds the texts whose Vietnamese wording has to be written again because the game's own words changed. The old wording
 * no longer shows by then, since it stands beside the old text; this tells the editors where one is due.
 */
public final class OutdatedWordings {

    /**
     * A text that lost its wording.
     *
     * @param path    where it stands, such as {@code objects[3].sections[0].body}
     * @param text    the game's words now
     * @param before  the game's words the wording was written for
     * @param wording what the Wiki said for them
     */
    public record Outdated(
            String path,
            String text,
            String before,
            String wording
    ) {
    }

    /**
     * @param exact its place, with the code of the thing it belongs to when that has one
     * @param kind  the same without its number in a list, for a text that moved within its thing
     */
    private record Place(
            String path,
            String exact,
            String kind,
            String text
    ) {
    }

    private OutdatedWordings() {
    }

    /** The texts of {@code now} that took the place of a reworded text of {@code before} and have no wording yet. */
    public static <C extends Record & TranslatedContent<C>> List<Outdated> between(C before, C now) {
        var old = places(before);
        var current = places(now);
        var known = count(old);
        var kept = count(current);
        var standing = current.stream().map(place -> place.exact() + "=" + place.text()).collect(Collectors.toSet());
        // A text that many things share may change in one of them only.
        var lost = new ArrayList<>(old.stream()
                .filter(place -> ModeTexts.wording(before, place.text()) != null)
                .filter(place -> kept.getOrDefault(place.text(), 0L) < known.get(place.text()))
                .filter(place -> !standing.contains(place.exact() + "=" + place.text())).toList());
        var fresh = current.stream()
                .filter(place -> !known.containsKey(place.text()) && ModeTexts.wording(now, place.text()) == null)
                .toList();

        var found = new LinkedHashMap<Place, Place>();
        pair(fresh, lost, found, Place::exact);
        pair(fresh, lost, found, Place::kind);

        var told = new HashSet<String>();
        return fresh.stream().filter(found::containsKey).filter(place -> told.add(place.text())).map(place -> {
            String text = found.get(place).text();
            return new Outdated(place.path(), place.text(), text, ModeTexts.wording(before, text));
        }).toList();
    }

    private static void pair(List<Place> fresh, List<Place> lost, Map<Place, Place> found,
            Function<Place, String> by) {
        for (var place : fresh) {
            if (found.containsKey(place)) {
                continue;
            }
            lost.stream().filter(each -> by.apply(each).equals(by.apply(place))).findFirst().ifPresent(each -> {
                found.put(place, each);
                lost.remove(each);
            });
        }
    }

    private static List<Place> places(Record content) {
        var places = new ArrayList<Place>();
        for (var part : ModeTexts.parts(content)) {
            String list = part.path() == null ? "" : part.path().substring(0, part.path().indexOf('['));
            String thing = part.code() == null ? list : list + "/" + part.code();
            part.texts().forEach((at, text) -> places.add(new Place(part.at(at),
                    part.code() == null ? part.at(at) : thing + "." + at,
                    thing + "." + at.replaceAll("\\[\\d+]", ""), text)));
        }
        return places;
    }

    private static Map<String, Long> count(List<Place> places) {
        return places.stream().collect(Collectors.groupingBy(Place::text, Collectors.counting()));
    }
}
