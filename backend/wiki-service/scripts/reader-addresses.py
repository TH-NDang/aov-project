"""Writes the network addresses the Wiki tells a reader's region by (ADR-106).

The source is the iptoasn-country table of ip-location-db (public domain, PDDL 1.0), which names the country of every
announced address. Only the countries that share one Windows clock are kept: nothing else tells them apart when such a
computer is set to English. Run it again about twice a year, from an empty folder:

    npm pack @ip-location-db/iptoasn-country
    tar xzf ip-location-db-iptoasn-country-*.tgz
    python3 <repository>/backend/wiki-service/scripts/reader-addresses.py package
"""

import csv
import ipaddress
import json
import pathlib
import sys

REGIONS = {"VN", "TH", "ID"}
OUTPUT = pathlib.Path(__file__).parents[1] / "src/main/resources/reader-region/address-ranges.txt"


def ranges(table):
    """The ranges of the kept countries in order, with neighbours of the same country joined."""
    joined = []
    with open(table, newline="") as rows:
        kept = ((ipaddress.ip_address(a), ipaddress.ip_address(b), c) for a, b, c in csv.reader(rows) if c in REGIONS)
        for first, last, region in sorted(kept):
            if joined and joined[-1][2] == region and int(joined[-1][1]) + 1 == int(first):
                joined[-1][1] = last
            else:
                joined.append([first, last, region])
    return joined


def main(package):
    version = json.loads((package / "package.json").read_text())["version"]
    lines = [
        f"# @ip-location-db/iptoasn-country {version}, PDDL 1.0. Written by scripts/reader-addresses.py; do not edit.",
    ]
    for family in ("ipv4", "ipv6"):
        lines += [f"{first} {last} {region}" for first, last, region in ranges(package / f"iptoasn-country-{family}.csv")]
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text("\n".join(lines) + "\n", newline="\n")
    print(f"{len(lines) - 1} ranges in {OUTPUT}")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
