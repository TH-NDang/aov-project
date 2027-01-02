package com.wikiaov.community.community.internal.library.domain;

import java.lang.Character.UnicodeScript;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Reads what a title of an official channel is about: its category from the words those channels use, and the heroes it
 * names. Both are guesses an editor can correct; a correction is kept when the titles are read again.
 */
public final class TitleReading {
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern APOSTROPHES = Pattern.compile("[’‘`´]");
    private static final int SHORTEST_NAME = 2;

    private static final List<String> HIGHLIGHT_WORDS = List.of("highlight", "highlights", "top play", "top plays",
            "top 3", "top 5", "top 10", "pentakill", "penta kill", "quadra kill", "khoanh khac", "goc nhin tuyen thu",
            "pha xu ly", "best play", "best plays");

    /** Scripts that write words without spaces between them, so the end of a word cannot be told from its letters. */
    private static final Set<UnicodeScript> UNSPACED = EnumSet.of(UnicodeScript.HAN, UnicodeScript.THAI,
            UnicodeScript.HIRAGANA, UnicodeScript.KATAKANA);

    /** Words naming a tournament or a stage of one, which a broadcast of a match carries beside its two teams. */
    private static final List<String> TOURNAMENT_WORDS = List.of("aic", "apl", "awc", "dtdv", "dau truong danh vong",
            "aog", "rpl", "gcs", "qog", "queens of glory", "sea games", "swiss stage", "vong bang", "playoff",
            "playoffs", "tu ket", "ban ket", "chung ket", "wildcard");

    /**
     * Phrases that hold a hero's name and mean something else: a phone, the everyday word for "at most", a player of
     * that name, the team Flash. Written with their accents, like the names.
     */
    private static final List<String> NOT_HEROES = List.of("pro max", "xs max", "max tầm", "max cấp", "max level",
            "max ping", "max sát thương", "max damage", "max dame", "gametv vs the flash");

    /** A player with a hero's name: once the text calls them by their team or as a friend, the name is the player's. */
    private static final Map<String, String> PLAYERS = Map.of("dcg yue", "yue", "阿yue", "yue");

    /**
     * Read before a match: a skin's effects video of an esports battle pass is a skin video, a story film of one a story,
     * and the festival of the game's birthday is an event even where it names its moments.
     */
    private static final List<Map.Entry<LibraryCategory, List<String>>> BEFORE_MATCHES = List.of(
            Map.entry(LibraryCategory.LORE, List.of("cot truyen", "comic", "animation", "hoat hinh", "truyen tranh",
                    "phim ky xao", "phim ki xao", "cinematic", "lore")),
            Map.entry(LibraryCategory.SKIN, List.of("hieu ung chieu thuc", "hieu ung trang phuc", "trang phuc",
                    "skin", "long tieng", "so su menh", "man hinh chon tuong")),
            Map.entry(LibraryCategory.EVENT, List.of("10fest", "10 fest")));

    /**
     * The first category whose words a title holds wins, so the order matters: a top-five of a final is a highlight, a
     * guide's word in a title without a match is a guide.
     */
    private static final List<Map.Entry<LibraryCategory, List<String>>> RULES = List.of(
            // How to get a skin or join an event is no guide to playing the hero it names.
            Map.entry(LibraryCategory.EVENT, List.of("huong dan nhan", "huong dan tham gia", "huong dan su kien",
                    "huong dan mua", "huong dan ve bua", "bi kip nhan", "su kien free")),
            Map.entry(LibraryCategory.SKIN, List.of("huong dan tien hoa", "hoc vien quai vat")),
            Map.entry(LibraryCategory.GUIDE, List.of("huong dan", "cach choi", "meo choi", "bi kip", "bi quyet",
                    "tips", "combo", "len do", "cach len", "bang ngoc", "phu hieu", "hoc vien", "tutorial", "guide",
                    "kinh nghiem", "cam nang", "giai thich chieu thuc", "giai thich ky nang",
                    // The channels' clips of one ability ("Tuong Max | Ky nang | ...") and of a new hero's whole kit.
                    "| ky nang", "gioi thieu ky nang", "bo chieu thuc |", "bo chieu thuc -")),
            // The update word keeps its accents: without them it also matches the Vietnamese for "the most skilful".
            Map.entry(LibraryCategory.UPDATE, List.of("cập nhật", "phien ban", "can bang", "patch", "update",
                    "dieu chinh", "q&a", "may chu thu nghiem")),
            // The official channel's hero spotlight series ("tam diem tuong") files with the heroes.
            Map.entry(LibraryCategory.HERO, List.of("tuong moi", "gioi thieu tuong", "ra mat tuong", "new hero",
                    "hero moi", "thong tin tuong", "tam diem tuong")),
            Map.entry(LibraryCategory.HIGHLIGHT, HIGHLIGHT_WORDS),
            Map.entry(LibraryCategory.ESPORTS, List.of("vs", "aic", "apl", "awc", "dtdv", "dau truong danh vong", "aog",
                    "swiss stage", "playoff", "playoffs", "chung ket", "vong bang", "mic check", "miccheck",
                    "phong van", "drawshow", "boc tham", "opening ceremony", "wildcard", "sea games",
                    "dai hoi the thao", "queens of glory", "qog", "rpl", "gcs", "tu phuong dai chien", "highschool",
                    "showmatch", "tuyen thu", "doi tuyen", "esports", "giai dau", "valor awards", "tu ket", "ban ket",
                    "dau xong thay sao", "tam diem tuan dau")),
            Map.entry(LibraryCategory.EVENT, List.of("su kien", "concert", "live at", "mo ban",
                    "the bai", "qua tang", "giftcode", "ngay hoi", "sinh nhat", "recap", "vlog", "phim tai lieu",
                    "teaser", "trailer")));

    private final List<Candidate> candidates;

    private TitleReading(List<Candidate> candidates) {
        this.candidates = candidates;
    }

    /** The names editors and readers use for one hero, in any language. */
    public record HeroName(
            UUID heroId,
            List<String> names
    ) {
        public HeroName {
            names = List.copyOf(names);
        }
    }

    /** Reads titles for these heroes; a longer name wins over a shorter one inside it, a form over its hero. */
    public static TitleReading of(Collection<HeroName> heroes) {
        var candidates = new ArrayList<Candidate>();
        for (var hero : heroes) {
            var spellings = new LinkedHashSet<String>();
            for (var name : hero.names()) {
                if (name == null) {
                    continue;
                }
                var text = lower(name).strip();
                if (text.length() < SHORTEST_NAME) {
                    continue;
                }
                spellings.add(text);
                // Titles write Azzen'Ka, D'Arcy or Tel'Annas without the apostrophe as often as with it.
                var joined = text.replace("'", "");
                if (!joined.equals(text) && joined.length() >= SHORTEST_NAME) {
                    spellings.add(joined);
                }
            }
            spellings.forEach(spelling -> candidates.add(new Candidate(hero.heroId(), spelling)));
        }
        candidates.sort(Comparator.comparingInt((Candidate candidate) -> candidate.spelling().length()).reversed());
        return new TitleReading(List.copyOf(candidates));
    }

    /**
     * The category a title's words point to; {@link LibraryCategory#OTHER} when none does. A word written without
     * accents matches the title without them; a word written with accents only matches them.
     */
    public static LibraryCategory category(String title) {
        var lowered = lower(title);
        var folded = fold(title);
        var early = firstMatch(BEFORE_MATCHES, lowered, folded);
        if (early != null) {
            return early;
        }
        if (isMatch(folded)) {
            return LibraryCategory.ESPORTS;
        }
        var late = firstMatch(RULES, lowered, folded);
        return late == null ? LibraryCategory.OTHER : late;
    }

    /** The same, where a video known to follow a player is that before anything its title says. */
    public static LibraryCategory category(String title, boolean playerView) {
        return playerView ? LibraryCategory.PLAYER_VIEW : category(title);
    }

    /**
     * A broadcast of a match names two sides and the tournament. A team whose name holds a guide's word ("All Combo")
     * must not make it a guide; a highlight of a match stays a highlight.
     */
    private static boolean isMatch(String folded) {
        return contains(folded, "vs") && TOURNAMENT_WORDS.stream().anyMatch(word -> contains(folded, word))
                && HIGHLIGHT_WORDS.stream().noneMatch(word -> contains(folded, word));
    }

    private static @Nullable LibraryCategory firstMatch(List<Map.Entry<LibraryCategory, List<String>>> rules,
            String lowered, String folded) {
        for (var rule : rules) {
            if (rule.getValue().stream().anyMatch(word -> contains(isPlain(word) ? folded : lowered, word))) {
                return rule.getKey();
            }
        }
        return null;
    }

    /** The heroes a title names, in the order they first appear; each once. */
    public List<UUID> heroes(String title) {
        var text = lower(title);
        var taken = new boolean[text.length()];
        NOT_HEROES.forEach(phrase -> take(text, phrase, taken));
        PLAYERS.forEach((called, name) -> {
            if (contains(text, called)) {
                take(text, name, taken);
            }
        });

        var found = new ArrayList<Hit>();
        for (var candidate : candidates) {
            for (int at : take(text, candidate.spelling(), taken)) {
                found.add(new Hit(candidate.heroId(), at));
            }
        }
        return found.stream().sorted(Comparator.comparingInt(Hit::at)).map(Hit::heroId).distinct().toList();
    }

    /** Where a title holds the words as whole words that nothing read earlier has taken; takes them. */
    private static List<Integer> take(String text, String words, boolean[] taken) {
        var starts = new ArrayList<Integer>();
        for (int at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + 1)) {
            int end = at + words.length();
            if (bounded(text, at, end) && free(taken, at, end)) {
                Arrays.fill(taken, at, end, true);
                starts.add(at);
            }
        }
        return starts;
    }

    /** Lower case with one kind of apostrophe; accents stay, so a Vietnamese word never reads as a hero's name. */
    static String lower(String text) {
        var composed = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFC);
        return APOSTROPHES.matcher(composed.toLowerCase(Locale.ROOT)).replaceAll("'");
    }

    /** Lower case without accents, for the category words. */
    static String fold(String text) {
        var lowered = lower(text).replace('đ', 'd');
        return MARKS.matcher(Normalizer.normalize(lowered, Normalizer.Form.NFD)).replaceAll("");
    }

    private static boolean isPlain(String word) {
        return word.chars().allMatch(character -> character < 128);
    }

    private static boolean contains(String text, String word) {
        int from = 0;
        while (true) {
            int at = text.indexOf(word, from);
            if (at < 0) {
                return false;
            }
            if (bounded(text, at, at + word.length())) {
                return true;
            }
            from = at + 1;
        }
    }

    /** Whether the letters at both ends belong to other words, as they do where the script changes or has no spaces. */
    private static boolean bounded(String text, int start, int end) {
        return (start == 0 || apart(text.charAt(start - 1), text.charAt(start)))
                && (end >= text.length() || apart(text.charAt(end - 1), text.charAt(end)));
    }

    private static boolean apart(char left, char right) {
        return !Character.isLetterOrDigit(left) || !Character.isLetterOrDigit(right) || unspaced(left)
                || unspaced(right);
    }

    private static boolean unspaced(char letter) {
        return UNSPACED.contains(UnicodeScript.of(letter));
    }

    private static boolean free(boolean[] taken, int start, int end) {
        for (int index = start; index < end; index++) {
            if (taken[index]) {
                return false;
            }
        }
        return true;
    }

    private record Candidate(
            UUID heroId,
            String spelling
    ) {
    }

    private record Hit(
            UUID heroId,
            int at
    ) {
    }
}
