package com.wikiaov.gamemode.internal.mapguide.domain;

import com.wikiaov.gamemode.internal.catalog.domain.GameModeContentRules;
import com.wikiaov.gamemode.internal.domain.ContentChecks;
import com.wikiaov.gamemode.internal.domain.MapGuideContent;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Area;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Lane;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.MapObject;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Point;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Relief;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.ReliefFigure;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Section;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Spot;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Step;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.TempoMoment;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Terrain;
import com.wikiaov.gamemode.internal.domain.MapGuideContent.Timing;
import com.wikiaov.gamemode.internal.domain.ModeTexts;
import com.wikiaov.platform.ApiFieldError;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/** Structural and reference rules of a battlefield map snapshot (spec 01, game modes section). */
public final class MapGuideContentRules {
    public static final Set<String> CATEGORIES = Set.of("STRUCTURE", "MINION", "MONSTER", "EPIC", "MECHANIC");

    /** Symbols the Wiki draws for map objects. */
    public static final Set<String> GLYPHS = Set.of("ALTAR", "BASE", "TOWER", "MINION", "RANGED", "SIEGE", "SUPER",
            "VANGUARD", "MONSTER", "GIANT", "DRAGON", "CAESAR", "BOSS", "KONG", "EYE", "HEAL", "BUSH", "PORTAL");

    /** A lane is drawn with the hero lane mark of the same name; {@code LANE} is the older name of either side lane. */
    public static final Set<String> LANE_GLYPHS = Set.of("TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT", "LANE");

    public static final Set<String> SIDES = Set.of("BLUE", "RED");

    /** Shapes of the drawn ground, from the bottom layer up: the jungle floor, the river, bushes and walls. */
    public static final Set<String> TERRAIN_KINDS = Set.of("JUNGLE", "RIVER", "BUSH", "WALL");

    public static final int MAX_OBJECTS = 120;

    public static final int MAX_POSITIONS = 12;
    public static final int MAX_PATROL_POINTS = 24;

    public static final int MAX_AREAS = 40;

    public static final int MAX_OUTLINE = 16;

    public static final int MAX_TERRAIN = 200;

    public static final int MAX_TERRAIN_OUTLINE = 64;

    /** Points along one side of the grid of heights; more only makes the page heavier. */
    public static final int MAX_RELIEF_SIZE = 640;

    /** The towers, bases and monsters of both sides and every form of the big monsters fit below this. */
    public static final int MAX_RELIEF_FIGURES = 64;

    /** A camera is a 3 by 4 matrix. */
    private static final int CAMERA_VALUES = 12;

    /** Spawn times and the timeline stop at two hours, well past any real match. */
    public static final int MAX_SECONDS = 7200;

    private MapGuideContentRules() {
    }

    /** Errors that block saving. Missing data is allowed in a draft; broken references are not. */
    public static List<ApiFieldError> validate(MapGuideContent content) {
        var checks = new ContentChecks();

        checks.text("name", content.name(), 120, false);
        checks.text("summary", content.summary(), 2000, false);
        var spots = objects(checks, content.objects());
        var taken = new HashSet<>(spots.keySet());
        areas(checks, content.areas(), taken);
        lanes(checks, content.lanes(), taken);
        tempo(checks, content.tempo(), spots);
        terrain(checks, content.terrain());
        relief(checks, content.relief(), spots.keySet());
        GameModeContentRules.sources(checks, "sources", content.sources());
        ModeTexts.validate(checks, content);

        return checks.errors();
    }

    /** Fields that must be filled before publication. */
    public static List<String> missingFields(MapGuideContent content) {
        var missing = new ArrayList<String>();
        if (content.name() == null || content.name().isBlank()) {
            missing.add("name");
        }
        if (content.objects().isEmpty()) {
            missing.add("objects");
        }
        for (int i = 0; i < content.objects().size(); i++) {
            var object = content.objects().get(i);
            if (object != null && object.family() == null && object.positions().isEmpty()) {
                missing.add("objects[" + i + "].positions");
            }
        }
        for (int i = 0; i < content.areas().size(); i++) {
            var area = content.areas().get(i);
            if (area != null && area.outline().size() < 3) {
                missing.add("areas[" + i + "].outline");
            }
        }
        for (int i = 0; i < content.terrain().size(); i++) {
            var shape = content.terrain().get(i);
            if (shape != null && shape.outline().size() < 3) {
                missing.add("terrain[" + i + "].outline");
            }
        }
        if (content.relief() != null) {
            for (int i = 0; i < content.relief().pictures().size(); i++) {
                var picture = content.relief().pictures().get(i);
                if (picture != null && picture.assetId() == null) {
                    missing.add("relief.pictures[" + i + "].assetId");
                }
            }
            for (int i = 0; i < content.relief().figures().size(); i++) {
                var figure = content.relief().figures().get(i);
                if (figure != null && figure.assetId() == null) {
                    missing.add("relief.figures[" + i + "].assetId");
                }
            }
        }
        return missing;
    }

    /** Every asset the snapshot refers to. */
    public static Set<UUID> assets(MapGuideContent content) {
        var ids = new LinkedHashSet<UUID>();
        if (content.backgroundAssetId() != null) {
            ids.add(content.backgroundAssetId());
        }
        ids.addAll(icons(content));
        ids.addAll(pictures(content));
        ids.addAll(reliefPictures(content));
        return ids;
    }

    /** Assets shown instead of the drawn symbol of an object. */
    public static Set<UUID> icons(MapGuideContent content) {
        var ids = new LinkedHashSet<UUID>();
        content.objects().stream().filter(o -> o != null && o.iconAssetId() != null)
                .forEach(o -> ids.add(o.iconAssetId()));
        return ids;
    }

    /** Pictures of the places of objects, those of either side. */
    public static Set<UUID> pictures(MapGuideContent content) {
        var ids = new LinkedHashSet<UUID>();
        content.objects().stream().filter(Objects::nonNull)
                .flatMap(o -> Stream.of(o.pictureAssetId(), o.redPictureAssetId()).filter(Objects::nonNull))
                .forEach(ids::add);
        return ids;
    }

    /** Pictures of the map in three dimensions: those laid over its ground and the monsters standing on it. */
    public static Set<UUID> reliefPictures(MapGuideContent content) {
        var ids = new LinkedHashSet<UUID>();
        if (content.relief() != null) {
            content.relief().pictures().stream().filter(Objects::nonNull)
                    .flatMap(p -> Stream.of(p.assetId(), p.bareAssetId()).filter(Objects::nonNull)).forEach(ids::add);
            content.relief().figures().stream().filter(f -> f != null && f.assetId() != null)
                    .forEach(f -> ids.add(f.assetId()));
        }
        return ids;
    }

    /**
     * Every reference other content may use for a place of this map: each object, area and lane code, and
     * {@code code.key} for each keyed position of an object.
     */
    public static Set<String> references(MapGuideContent content) {
        var references = new LinkedHashSet<String>();
        for (var object : content.objects()) {
            if (object == null || object.code() == null) {
                continue;
            }
            references.add(object.code());
            object.positions().stream().filter(spot -> spot != null && spot.key() != null)
                    .forEach(spot -> references.add(object.code() + "." + spot.key()));
        }
        content.areas().stream().filter(area -> area != null && area.code() != null)
                .forEach(area -> references.add(area.code()));
        content.lanes().stream().filter(lane -> lane != null && lane.code() != null)
                .forEach(lane -> references.add(lane.code()));
        return references;
    }

    /** Checks the objects and returns the keys of the places of each object by its code. */
    private static Map<String, Set<String>> objects(ContentChecks checks, List<MapObject> objects) {
        checks.size("objects", objects, MAX_OBJECTS);
        var codes = new HashSet<String>();
        var spots = new HashMap<String, Set<String>>();
        var families = new HashMap<String, String>();
        for (int i = 0; i < objects.size(); i++) {
            var object = objects.get(i);
            String at = "objects[" + i + "]";
            if (object == null) {
                checks.fail(at, "REQUIRED", "An object entry is required.");
                continue;
            }
            checks.code(at + ".code", object.code(), codes);
            checks.text(at + ".name", object.name(), 120, true);
            checks.oneOf(at + ".category", object.category(), CATEGORIES, true);
            checks.oneOf(at + ".glyph", object.glyph(), GLYPHS, false);
            checks.text(at + ".summary", object.summary(), 300, false);
            checks.size(at + ".tags", object.tags(), 6);
            for (int t = 0; t < object.tags().size(); t++) {
                checks.text(at + ".tags[" + t + "]", object.tags().get(t), 40, true);
            }
            timing(checks, at + ".firstSpawn", object.firstSpawn());
            timing(checks, at + ".respawn", object.respawn());
            timing(checks, at + ".leaves", object.leaves());
            sections(checks, at + ".sections", object.sections());
            if (object.change() != null) {
                section(checks, at + ".change", object.change());
            }
            patrol(checks, at + ".patrol", object);
            var keys = spots(checks, at + ".positions", object.positions());

            if (object.code() != null) {
                spots.putIfAbsent(object.code(), keys);
            }
            if (object.family() != null && object.code() != null) {
                families.put(object.code(), object.family());
            }
        }

        // A family points at another object that heads a family itself, so forms never nest.
        for (int i = 0; i < objects.size(); i++) {
            var object = objects.get(i);
            if (object == null || object.family() == null) {
                continue;
            }
            String at = "objects[" + i + "].family";
            if (!codes.contains(object.family()) || object.family().equals(object.code())) {
                checks.fail(at, "UNKNOWN_REFERENCE", "No other object has this code.");
            } else if (families.containsKey(object.family())) {
                checks.fail(at, "NESTED_FAMILY", "Point at the family head, not at one of its forms.");
            }
        }

        return spots;
    }

    /** Forms walk the way of their family head, so only a head has one. */
    private static void patrol(ContentChecks checks, String path, MapObject object) {
        var patrol = object.patrol();
        if (patrol == null) {
            return;
        }
        if (object.family() != null) {
            checks.fail(path, "NOT_ALLOWED", "Give the way to the family head; its forms share it.");
        }
        checks.range(path + ".seconds", patrol.seconds(), 0, MAX_SECONDS, true);
        checks.text(path + ".note", patrol.note(), 300, false);
        if (patrol.path().size() < 2) {
            checks.fail(path + ".path", "REQUIRED", "A way needs at least two points.");
        }
        steps(checks, path + ".path", patrol.path());
    }

    /** The way of a patrol: walked from point to point, or leapt where a point says so, but walked somewhere. */
    private static void steps(ContentChecks checks, String path, List<Step> steps) {
        points(checks, path, steps.stream().map(step -> step == null ? null : new Point(step.x(), step.y())).toList(),
                MAX_PATROL_POINTS);
        boolean walks = false;
        for (int i = 0; i < steps.size(); i++) {
            var step = steps.get(i);
            boolean leaps = step != null && Boolean.TRUE.equals(step.leap());
            if (i == 0 && leaps) {
                checks.fail(path + "[0].leap", "NOT_ALLOWED", "The way starts here, so nothing leaps to it.");
            }
            walks |= i > 0 && !leaps;
        }
        if (steps.size() > 1 && !walks) {
            checks.fail(path, "REQUIRED", "The monster must walk between two points at least.");
        }
    }

    /** Places of one object: a stable key for each when there are several, so references can name one of them. */
    private static Set<String> spots(ContentChecks checks, String path, List<Spot> spots) {
        checks.size(path, spots, MAX_POSITIONS);
        var keys = new HashSet<String>();
        for (int i = 0; i < spots.size(); i++) {
            var spot = spots.get(i);
            String at = path + "[" + i + "]";
            if (spot == null) {
                checks.fail(at, "REQUIRED", "A position is required.");
                continue;
            }
            if (spot.key() != null) {
                checks.code(at + ".key", spot.key(), keys);
            } else if (spots.size() > 1) {
                checks.fail(at + ".key", "REQUIRED", "Name each place when the object stands in several.");
            }
            checks.oneOf(at + ".side", spot.side(), SIDES, false);
            checks.text(at + ".label", spot.label(), 80, false);
            point(checks, at, new Point(spot.x(), spot.y()));
        }
        return keys;
    }

    /** Areas share one set of codes with objects and lanes, so a reference names exactly one place. */
    private static void areas(ContentChecks checks, List<Area> areas, Set<String> taken) {
        checks.size("areas", areas, MAX_AREAS);
        var codes = new HashSet<String>();
        for (int i = 0; i < areas.size(); i++) {
            var area = areas.get(i);
            String at = "areas[" + i + "]";
            if (area == null) {
                checks.fail(at, "REQUIRED", "An area entry is required.");
                continue;
            }
            sharedCode(checks, at + ".code", area.code(), codes, taken);
            checks.text(at + ".name", area.name(), 120, true);
            checks.oneOf(at + ".side", area.side(), SIDES, false);
            checks.text(at + ".summary", area.summary(), 500, false);
            points(checks, at + ".outline", area.outline(), MAX_OUTLINE);
        }
        taken.addAll(codes);
    }

    private static void lanes(ContentChecks checks, List<Lane> lanes, Set<String> taken) {
        checks.size("lanes", lanes, 10);
        var codes = new HashSet<String>();
        for (int i = 0; i < lanes.size(); i++) {
            var lane = lanes.get(i);
            String at = "lanes[" + i + "]";
            if (lane == null) {
                checks.fail(at, "REQUIRED", "A lane entry is required.");
                continue;
            }
            sharedCode(checks, at + ".code", lane.code(), codes, taken);
            checks.text(at + ".name", lane.name(), 120, true);
            checks.oneOf(at + ".glyph", lane.glyph(), LANE_GLYPHS, false);
            checks.text(at + ".body", lane.body(), 4000, false);
            checks.size(at + ".heroCodes", lane.heroCodes(), 30);
            var heroes = new HashSet<String>();
            for (int h = 0; h < lane.heroCodes().size(); h++) {
                checks.code(at + ".heroCodes[" + h + "]", lane.heroCodes().get(h), heroes);
            }
            points(checks, at + ".positions", lane.positions(), 4);
            points(checks, at + ".path", lane.path(), 12);
        }
        taken.addAll(codes);
    }

    private static void sharedCode(ContentChecks checks, String path, String code, Set<String> own,
            Set<String> taken) {
        int before = checks.errors().size();
        checks.code(path, code, own);
        if (checks.errors().size() == before && taken.contains(code)) {
            checks.fail(path, "DUPLICATE_CODE", "An object, area or lane already uses this code.");
        }
    }

    private static void tempo(ContentChecks checks, List<TempoMoment> tempo, Map<String, Set<String>> spots) {
        checks.size("tempo", tempo, 20);
        var seen = new HashSet<Integer>();
        Integer previous = null;
        for (int i = 0; i < tempo.size(); i++) {
            var moment = tempo.get(i);
            String at = "tempo[" + i + "]";
            if (moment == null) {
                checks.fail(at, "REQUIRED", "A timeline entry is required.");
                continue;
            }
            checks.range(at + ".seconds", moment.seconds(), 0, MAX_SECONDS, true);
            if (moment.seconds() != null) {
                if (!seen.add(moment.seconds())) {
                    checks.fail(at + ".seconds", "DUPLICATE_TIME", "Another timeline entry has this time.");
                } else if (previous != null && moment.seconds() < previous) {
                    checks.fail(at + ".seconds", "OUT_OF_ORDER", "List the timeline in ascending time.");
                }
                previous = moment.seconds();
            }
            checks.text(at + ".phase", moment.phase(), 40, false);
            checks.text(at + ".notice", moment.notice(), 160, false);
            checks.size(at + ".callouts", moment.callouts(), 8);
            for (int c = 0; c < moment.callouts().size(); c++) {
                var callout = moment.callouts().get(c);
                String calloutAt = at + ".callouts[" + c + "]";
                if (callout == null) {
                    checks.fail(calloutAt, "REQUIRED", "A callout entry is required.");
                    continue;
                }
                checks.text(calloutAt + ".label", callout.label(), 80, true);
                var keys = callout.objectCode() == null ? null : spots.get(callout.objectCode());
                if (callout.objectCode() != null && keys == null) {
                    checks.fail(calloutAt + ".objectCode", "UNKNOWN_REFERENCE", "No object has this code.");
                }
                if (callout.spotKey() != null && (keys == null || !keys.contains(callout.spotKey()))) {
                    checks.fail(calloutAt + ".spotKey", "UNKNOWN_REFERENCE", "The object has no place with this key.");
                }
                point(checks, calloutAt, new Point(callout.x(), callout.y()));
            }
            checks.size(at + ".steps", moment.steps(), 10);
            for (int s = 0; s < moment.steps().size(); s++) {
                checks.text(at + ".steps[" + s + "]", moment.steps().get(s), 1000, true);
            }
        }
    }

    private static void terrain(ContentChecks checks, List<Terrain> terrain) {
        checks.size("terrain", terrain, MAX_TERRAIN);
        for (int i = 0; i < terrain.size(); i++) {
            var shape = terrain.get(i);
            String at = "terrain[" + i + "]";
            if (shape == null) {
                checks.fail(at, "REQUIRED", "A terrain entry is required.");
                continue;
            }
            checks.oneOf(at + ".kind", shape.kind(), TERRAIN_KINDS, true);
            points(checks, at + ".outline", shape.outline(), MAX_TERRAIN_OUTLINE);
        }
    }

    private static void relief(ContentChecks checks, Relief relief, Set<String> objects) {
        if (relief == null) {
            return;
        }
        if (relief.pictures().isEmpty()) {
            checks.fail("relief.pictures", "REQUIRED", "Give at least one picture.");
        }
        checks.size("relief.pictures", relief.pictures(), 2);
        for (int i = 0; i < relief.pictures().size(); i++) {
            var picture = relief.pictures().get(i);
            String at = "relief.pictures[" + i + "]";
            if (picture == null) {
                checks.fail(at, "REQUIRED", "A picture entry is required.");
                continue;
            }
            if (picture.camera().size() != CAMERA_VALUES || picture.camera().stream().anyMatch(v -> !finite(v))) {
                checks.fail(at + ".camera", "INVALID_VALUE", "Give the camera as " + CAMERA_VALUES + " numbers.");
            }
        }
        figures(checks, relief.figures(), objects);
        between(checks, "relief.margin", relief.margin(), 0, 20);
        between(checks, "relief.low", relief.low(), -20, 40);
        between(checks, "relief.high", relief.high(), -20, 40);
        if (finite(relief.low()) && finite(relief.high()) && relief.low() >= relief.high()) {
            checks.fail("relief.high", "OUT_OF_ORDER", "The highest point must be above the lowest.");
        }
        checks.range("relief.size", relief.size(), 2, MAX_RELIEF_SIZE, true);
        if (relief.size() != null && relief.size() <= MAX_RELIEF_SIZE
                && byteCount(relief.heights()) != relief.size() * relief.size()) {
            checks.fail("relief.heights", "INVALID_VALUE", "Give one height for every point of the grid.");
        }
    }

    private static void figures(ContentChecks checks, List<ReliefFigure> figures, Set<String> objects) {
        checks.size("relief.figures", figures, MAX_RELIEF_FIGURES);
        var shown = new HashSet<String>();
        for (int i = 0; i < figures.size(); i++) {
            var figure = figures.get(i);
            String at = "relief.figures[" + i + "]";
            if (figure == null) {
                checks.fail(at, "REQUIRED", "A figure entry is required.");
                continue;
            }
            if (figure.objectCode() == null || !objects.contains(figure.objectCode())) {
                checks.fail(at + ".objectCode", "UNKNOWN_REFERENCE", "No object has this code.");
            } else if (!shown.add(figure.objectCode() + " " + figure.side())) {
                checks.fail(at + ".objectCode", "DUPLICATE_REFERENCE", "The object has a figure already.");
            }
            checks.oneOf(at + ".side", figure.side(), SIDES, false);
            between(checks, at + ".width", figure.width(), 0, 40);
            between(checks, at + ".footX", figure.footX(), 0, 1);
            between(checks, at + ".footY", figure.footY(), 0, 1);
        }
    }

    private static void between(ContentChecks checks, String path, Double value, int min, int max) {
        if (value == null) {
            checks.fail(path, "REQUIRED", "A value is required.");
        } else if (!finite(value) || value < min || value > max) {
            checks.fail(path, "OUT_OF_RANGE", "Use a value from " + min + " to " + max + ".");
        }
    }

    private static boolean finite(Double value) {
        return value != null && Double.isFinite(value);
    }

    /** How many bytes a base64 text holds, or -1 when it is not one. */
    private static int byteCount(String text) {
        try {
            return text == null ? -1 : Base64.getDecoder().decode(text).length;
        } catch (IllegalArgumentException notBase64) {
            return -1;
        }
    }

    private static void timing(ContentChecks checks, String path, Timing timing) {
        if (timing == null) {
            return;
        }
        checks.range(path + ".seconds", timing.seconds(), 0, MAX_SECONDS, false);
        checks.text(path + ".note", timing.note(), 500, false);
        if (timing.seconds() == null && (timing.note() == null || timing.note().isBlank())) {
            checks.fail(path, "REQUIRED", "Give the time in seconds or describe it.");
        }
    }

    private static void sections(ContentChecks checks, String path, List<Section> sections) {
        checks.size(path, sections, 12);
        for (int i = 0; i < sections.size(); i++) {
            var section = sections.get(i);
            if (section == null) {
                checks.fail(path + "[" + i + "]", "REQUIRED", "A section entry is required.");
                continue;
            }
            section(checks, path + "[" + i + "]", section);
        }
    }

    private static void section(ContentChecks checks, String path, Section section) {
        checks.text(path + ".title", section.title(), 120, true);
        checks.text(path + ".body", section.body(), 4000, true);
    }

    private static void points(ContentChecks checks, String path, List<Point> points, int max) {
        checks.size(path, points, max);
        for (int i = 0; i < points.size(); i++) {
            var point = points.get(i);
            if (point == null) {
                checks.fail(path + "[" + i + "]", "REQUIRED", "A point is required.");
                continue;
            }
            point(checks, path + "[" + i + "]", point);
        }
    }

    private static void point(ContentChecks checks, String path, Point point) {
        coordinate(checks, path + ".x", point.x());
        coordinate(checks, path + ".y", point.y());
    }

    private static void coordinate(ContentChecks checks, String path, Double value) {
        if (value == null) {
            checks.fail(path, "REQUIRED", "A value is required.");
        } else if (value.isNaN() || value < 0 || value > 100) {
            checks.fail(path, "OUT_OF_RANGE", "Use a value from 0 to 100.");
        }
    }
}
