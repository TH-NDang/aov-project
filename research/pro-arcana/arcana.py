"""The 90 arcana of the game (30 kinds x 3 tiers) with their stats, as moba.garena.tw/game/katha lists them.

Kinds follow the game's icon ids: tier I is 401xx, tier II 402xx, tier III 400xx, and the last two digits are the
kind (red 22-31, purple 44-53, green 66-75). Look-alike groups ("symbols") follow the rule of
frontend/packages/ui/src/lib/arcana-symbols.ts: the stats decide which picture a kind wears.
"""

from dataclasses import dataclass, field
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "katha-tw.tsv"

# Stat names of the Taiwanese list, in the shared stat codes of the Wiki.
TW_STATS = {
    "物理攻擊": "physical-attack", "物理攻擊力": "physical-attack",
    "魔法攻擊": "magic-attack", "魔法攻擊力": "magic-attack",
    "暴擊率": "critical-chance", "暴擊效果": "critical-damage",
    "攻擊速度": "attack-speed", "攻速加成": "attack-speed",
    "最大生命": "max-health", "每5秒回血": "health-regen-per-five-seconds", "生命回復": "health-regen-per-five-seconds",
    "物理吸血": "physical-lifesteal", "魔法吸血": "magic-lifesteal",
    "物理防禦": "armor", "物理防禦力": "armor", "魔法防禦": "magic-defense", "魔法防禦力": "magic-defense",
    "物理穿透": "armor-penetration", "魔法穿透": "magic-penetration",
    "跑速": "movement-speed", "冷卻縮減": "cooldown-reduction",
}

# Vietnamese names as the game's panel writes them.
VI_STATS = {
    "physical-attack": "Công vật lý", "magic-attack": "Công phép", "critical-chance": "Tỷ lệ chí mạng",
    "critical-damage": "Sát thương chí mạng", "attack-speed": "Tốc đánh", "max-health": "Máu tối đa",
    "health-regen-per-five-seconds": "Hồi máu/5s", "physical-lifesteal": "Hút máu", "magic-lifesteal": "Hút máu phép",
    "armor": "Giáp", "magic-defense": "Giáp phép", "armor-penetration": "Xuyên giáp",
    "magic-penetration": "Xuyên giáp phép", "movement-speed": "Tốc chạy", "cooldown-reduction": "Giảm hồi chiêu",
}

COLORS = {range(22, 32): "RED", range(44, 54): "PURPLE", range(66, 76): "GREEN"}
VI_COLORS = {"RED": "Đỏ", "PURPLE": "Tím", "GREEN": "Xanh"}
ROMAN = {1: "I", 2: "II", 3: "III"}
TIER_PREFIX = {"401": 1, "402": 2, "400": 3}

# A look-alike group is named by the stats its arcana share (owner rule), never by the shape of its symbol.
GROUP_STATS = {
    ("RED", "crown"): ["critical-chance"], ("RED", "sigil"): ["magic-attack"],
    ("RED", "feather"): ["attack-speed"], ("RED", "sword"): ["physical-attack"],
    ("PURPLE", "drop"): ["physical-lifesteal", "magic-lifesteal"], ("PURPLE", "heart"): ["max-health"],
    ("PURPLE", "bolt"): ["movement-speed"],
    ("GREEN", "sigil"): ["magic-defense", "magic-penetration"], ("GREEN", "feather"): ["cooldown-reduction"],
    ("GREEN", "sword"): ["armor", "armor-penetration"],
}


def symbol_of(color, keys):
    """The picture a kind of this color and these stats wears, as arcana-symbols.ts decides it."""
    has = lambda *codes: any(code in keys for code in codes)  # noqa: E731
    if color == "RED":
        return "sigil" if has("magic-attack") else "sword" if has("physical-attack") else "feather" if has("attack-speed") else "crown"
    if color == "PURPLE":
        return "drop" if has("physical-lifesteal", "magic-lifesteal") else "heart" if has("max-health") else "bolt"
    return "feather" if has("cooldown-reduction") else "sword" if has("armor", "armor-penetration") else "sigil"


def group_label(color, symbol):
    return " / ".join(VI_STATS[key] for key in GROUP_STATS[(color, symbol)])


@dataclass(frozen=True)
class Arcana:
    icon: int  # the game's icon id, e.g. 40229
    kind: int  # 22-75, shared by the three tiers
    tier: int
    color: str
    tw_name: str
    stats: dict = field(hash=False, compare=False)

    @property
    def symbol(self):
        return symbol_of(self.color, self.stats)

    @property
    def percent(self):
        return {key for key in self.stats if key in PERCENT}

    @property
    def vi_name(self):
        return f"{VI_COLORS[self.color]} {ROMAN[self.tier]} " + "/".join(VI_STATS[key] for key in self.stats)

    def describe(self):
        return "; ".join(f"{VI_STATS[k]} +{fmt(v)}{'%' if k in PERCENT else ''}" for k, v in self.stats.items())


PERCENT = {"critical-chance", "critical-damage", "attack-speed", "physical-lifesteal", "magic-lifesteal",
           "movement-speed", "cooldown-reduction"}


def fmt(value):
    value = round(value, 2)
    return str(int(value)) if value == int(value) else f"{value:g}"


def load(path=SOURCE):
    """Every arcana of the source list, by icon id."""
    result = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        name, icon, raw = line.split("\t")
        icon = int(icon)
        kind = icon % 100
        color = next(c for r, c in COLORS.items() if kind in r)
        stats = {}
        for part in filter(None, raw.split("|")):
            match = re.fullmatch(r"(.+?)\+([\d.]+)%?", part.strip())
            if not match:
                raise ValueError(f"Unreadable stat {part!r} of {name}")
            stats[TW_STATS[match.group(1)]] = float(match.group(2))
        result[icon] = Arcana(icon, kind, TIER_PREFIX[str(icon)[:3]], color, re.sub(r"^\d級奧義[:：]", "", name), stats)
    if len(result) != 90:
        raise ValueError(f"Expected 90 arcana, read {len(result)}")
    return result
