package com.wikiaov.community.community.internal.channels.domain;

import java.text.Normalizer;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Whether an upload is about a game other than Arena of Valor, told by its title. The game itself is often not named
 * ("Rank", "1231 viewers' room"), so a title counts as about another game only when it names one and does not name
 * Arena of Valor as well. Read over the 1,886 newest titles of the 129 channels linked on 2027-01-02.
 */
public final class OtherGame {
    /** The game by its names on the sites' channels: Vietnam, Thailand, Taiwan and the rest. */
    private static final Pattern OURS = Pattern.compile(
            word("aov|rov|arena of valor|liên quân|lien quan") + "|傳說對決|传说对决", flags());
    private static final Pattern OTHERS = Pattern.compile(word("""
        fifa|fc online|fc mobile|valorant|honou?r of kings|league of legends|liên minh huyền thoại|lmht|wild rift|
        teamfight tactics|tft|đtcl|đấu trường chân lý|pubgm?|pmgc|free fire|minecraft|roblox|mlbb|mobile legends|
        genshin|honkai|wuthering waves|gta|one piece card|poppy playtime|counter strike|dota""".replace("\n", ""))
            + "|王者榮耀|王者荣耀|英雄聯盟|激鬥峽谷|聯盟戰棋|當個創世神|原神|異環|鳴潮|การ์ด ?one ?piece", flags());
    /** In capitals only: in lower case it is how young Vietnamese readers write "not". */
    private static final Pattern HONOR_OF_KINGS = Pattern.compile("(?<![\\p{IsLatin}\\d])HOK(?!\\p{IsLatin})");

    private OtherGame() {
    }

    /** Whether the title names another game and not this one. */
    public static boolean named(@Nullable String title) {
        if (title == null) {
            return false;
        }
        var text = Normalizer.normalize(title, Normalizer.Form.NFC);
        return !OURS.matcher(text).find() && (OTHERS.matcher(text).find() || HONOR_OF_KINGS.matcher(text).find());
    }

    /**
     * Latin words that stand alone. Thai and Chinese are written against them without a space, so only a Latin letter
     * beside one makes it part of another word; a number after it is a version or a day.
     */
    private static String word(String words) {
        return "(?<![\\p{IsLatin}\\d])(?:" + words + ")(?!\\p{IsLatin})";
    }

    private static int flags() {
        return Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;
    }
}
