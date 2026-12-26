package com.wikiaov.gamemode.internal.domain;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.wikiaov.gamemode.internal.domain.GameModeContent.Source;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * One consistent snapshot of the in-game battlefield encyclopedia of a mode: the objects on the map, named areas, the
 * lanes and the match tempo. Positions are top-down percentages of the square map: {@code x} grows to the right,
 * {@code y} grows downwards, the blue side's base is at the bottom left and the red side's at the top right.
 *
 * <p>Other content refers to a place by a stable reference: an object, lane or area {@code code}, or
 * {@code code.key} for one position of an object (see {@code MapGuideContentRules.references}). Codes and keys are
 * never renamed once published.
 *
 * <p>Body texts follow the rule section convention: lines starting with "- " are bullet points.
 *
 * @param backgroundAssetId optional map art shown under the markers instead of the drawn map
 * @param terrain           shapes of the drawn ground under the markers, such as walls and the river; not shown over
 *                          map art
 * @param relief            optional ground in three dimensions, coloured by pictures of the game; the Wiki offers it as a
 *                          second look of the map
 */
public record MapGuideContent(
        @ReaderText String name,
        LocalDate observedOn,
        @ReaderText String summary,
        UUID backgroundAssetId,
        List<MapObject> objects,
        List<Area> areas,
        List<Lane> lanes,
        List<TempoMoment> tempo,
        List<Source> sources,
        List<Terrain> terrain,
        Relief relief,
        @JsonInclude(JsonInclude.Include.NON_EMPTY) Map<String, Map<String, String>> translations
) implements TranslatedContent<MapGuideContent> {

    public MapGuideContent {
        objects = copy(objects);
        areas = copy(areas);
        lanes = copy(lanes);
        tempo = copy(tempo);
        sources = copy(sources);
        terrain = copy(terrain);
        translations = translations == null ? Map.of() : Map.copyOf(translations);
    }

    public static MapGuideContent empty() {
        return new MapGuideContent(null, null, null, null, null, null, null, null, null, null, null, null);
    }

    @Override
    public MapGuideContent withTranslations(Map<String, Map<String, String>> replacement) {
        return new MapGuideContent(name, observedOn, summary, backgroundAssetId, objects, areas, lanes, tempo, sources,
                terrain, relief, replacement);
    }

    @Override
    public @Nullable String leadText() {
        return summary == null || summary.isBlank() ? name : summary;
    }

    private static <T> List<T> copy(List<T> values) {
        return values == null ? List.of() : List.copyOf(values);
    }

    /**
     * A building, minion, monster or mechanic of the map, with the game's tags and texts.
     *
     * @param category  {@code STRUCTURE}, {@code MINION}, {@code MONSTER}, {@code EPIC} or {@code MECHANIC}
     * @param glyph     the drawn symbol of the object, see the content rules
     * @param iconAssetId    optional uploaded icon shown instead of the drawn symbol
     * @param pictureAssetId optional picture of the place, shown in the object's details
     * @param redPictureAssetId optional picture of the red side's, for what looks different on each side; the other
     *                  picture is then the blue side's
     * @param family    code of the object this one is a form of (the dark Caesar of Caesar); forms have no marker of
     *                  their own and are shown with their family head
     * @param tags      the game's labels, such as the big monster or vision tags
     * @param leaves    optional time at which it goes away by itself when nobody has taken it
     * @param change    the game's latest change note, shown under its changes switch
     * @param positions where the object stands; empty for forms and for objects without a fixed place
     * @param patrol    optional way the object and its forms walk from some time on, when they leave their places
     */
    public record MapObject(
            String code,
            @ReaderText String name,
            String category,
            String glyph,
            UUID iconAssetId,
            UUID pictureAssetId,
            UUID redPictureAssetId,
            String family,
            @ReaderText List<String> tags,
            @ReaderText String summary,
            Timing firstSpawn,
            Timing respawn,
            Timing leaves,
            List<Section> sections,
            Section change,
            List<Spot> positions,
            Patrol patrol
    ) {

        public MapObject {
            tags = copy(tags);
            sections = copy(sections);
            positions = copy(positions);
        }
    }

    /**
     * A spawn time as the game words it. {@code seconds} is set when the time is fixed; {@code note} holds the game's
     * wording or the condition when it is not.
     */
    public record Timing(
            Integer seconds,
            @ReaderText String note
    ) {
    }

    /**
    * The way a monster walks up and down from a time of the match on.
    *
    * @param note optional line about it, shown with the times of the monster
    * @param path the way in order, starting where the monster comes out
    */
    public record Patrol(
            Integer seconds,
            @ReaderText String note,
            List<Step> path
    ) {

        public Patrol {
            path = copy(path);
        }
    }

    /**
     * A point of a patrol's way.
     *
     * @param leap true when the monster comes here from the point before through a gate, without walking
     */
    public record Step(
            Double x,
            Double y,
            Boolean leap
    ) {
    }

    public record Section(
            @ReaderText String title,
            @ReaderText String body
    ) {
    }

    public record Point(
            Double x,
            Double y
    ) {
    }

    /**
     * One place where an object stands.
     *
     * @param key   stable name of the place within its object, such as {@code xanh-giua}; required when the object
     *              stands in more than one place
     * @param side  {@code BLUE} or {@code RED} for a place that belongs to one side, null for a neutral one
     * @param label optional short name of the place, such as the lane it guards
     */
    public record Spot(
            String key,
            String side,
            @ReaderText String label,
            Double x,
            Double y
    ) {
    }

    /**
     * A named region of the map, such as a pit, the river or one side's jungle, for references from other content.
     *
     * @param side    {@code BLUE}, {@code RED} or null for a neutral area
     * @param outline the polygon of the area, at least three points
     */
    public record Area(
            String code,
            @ReaderText String name,
            String side,
            @ReaderText String summary,
            List<Point> outline
    ) {

        public Area {
            outline = copy(outline);
        }
    }

    /**
     * A lane or role of the lanes tab.
     *
     * @param glyph     {@code TOP}, {@code JUNGLE}, {@code MID}, {@code DRAGON} or {@code SUPPORT}, the hero lane whose
     *                  mark it wears; the older {@code LANE} is a side lane told apart by where it runs
     * @param heroCodes heroes the editors suggest for the role, linking to the hero catalog
     * @param positions where the role marker stands on the reader's side
     * @param path      the lane's route on the reader's side, empty for roaming roles
     */
    public record Lane(
            String code,
            @ReaderText String name,
            String glyph,
            @ReaderText String body,
            List<String> heroCodes,
            List<Point> positions,
            List<Point> path
    ) {

        public Lane {
            heroCodes = copy(heroCodes);
            positions = copy(positions);
            path = copy(path);
        }
    }

    /**
     * A mark on the match timeline of the tempo tab.
     *
     * @param phase    a name for this part of the match in older content, such as mid game; no page shows it any more
     * @param notice   what a player should watch for from this time on, in one sentence; null when nothing stands out
     * @param callouts labelled points on the map at this time
     * @param steps    the texts for this time, in order; one that begins with an object's name and a colon speaks of
     *                 that object
     */
    public record TempoMoment(
            Integer seconds,
            String phase,
            @ReaderText String notice,
            List<Callout> callouts,
            @ReaderText List<String> steps
    ) {

        public TempoMoment {
            callouts = copy(callouts);
            steps = copy(steps);
        }
    }

    /**
     * A labelled point; {@code objectCode} opens that object's details when set, and {@code spotKey} names which of
     * its places the label marks.
     */
    public record Callout(
            @ReaderText String label,
            String objectCode,
            String spotKey,
            Double x,
            Double y
    ) {
    }

    /**
     * A shape of the drawn ground. Terrain only draws the map: other content refers to areas, never to terrain.
     *
     * @param kind    {@code WALL}, {@code RIVER}, {@code JUNGLE} (the jungle floor) or {@code BUSH}
     * @param outline the polygon of the shape, at least three points; the Wiki rounds its corners
     */
    public record Terrain(
            String kind,
            List<Point> outline
    ) {

        public Terrain {
            outline = copy(outline);
        }
    }

    /**
     * The ground as heights over a square grid, with the pictures laid over it from where they were taken.
     *
     * @param pictures one or two pictures; the second shows the ground from the opposite side
     * @param figures  the big monsters, which the pictures were taken without
     * @param margin   how far the grid reaches past every edge of the map, in percent of the map
     * @param size     points along one side of the grid
     * @param low      height of the lowest byte, in percent of the map
     * @param high     height of the highest byte
     * @param heights  one byte a point, row by row from the top left, in base64
     */
    public record Relief(
            List<ReliefPicture> pictures,
            List<ReliefFigure> figures,
            Double margin,
            Integer size,
            Double low,
            Double high,
            String heights
    ) {

        public Relief {
            pictures = copy(pictures);
            figures = copy(figures);
        }
    }

    /**
     * @param bareAssetId the same picture without what stands on the map, for the ground under a model of it
     * @param camera      the camera that took the picture as a 3 by 4 matrix, row by row: it takes
     *                    {@code (x, y, height, 1)} to the place in the picture, from 0 to 1 across and down once divided
     *                    by the third value
     */
    public record ReliefPicture(
            UUID assetId,
            UUID bareAssetId,
            List<Double> camera
    ) {

        public ReliefPicture {
            camera = copy(camera);
        }
    }

    /**
     * A monster or a building cut out of a game picture, to stand on the photographed ground.
     *
     * @param objectCode the object it shows; it stands in the places of that object's family
     * @param side       {@code BLUE} or {@code RED} when it stands only in that side's places, null for all of them
     * @param width      how wide the picture is where it stands, in percent of the map
     * @param footX      the point of the picture that touches the ground, from 0 to 1 across it
     * @param footY      the same from 0 to 1 down it
     */
    public record ReliefFigure(
            String objectCode,
            String side,
            UUID assetId,
            Double width,
            Double footX,
            Double footY
    ) {
    }
}
