# What the licence covers, and what it does not

Copyright © 2026 TH-NDang and the contributors of AthaHub.

The code and the documentation written for this project are licensed under the GNU Affero General Public License,
version 3 only ([LICENSE](LICENSE), SPDX `AGPL-3.0-only`). Everything below is not: it belongs to someone else or is kept
apart, and the project's licence gives you no right to it.

AthaHub is a fan project. It is not affiliated with or endorsed by Garena, Tencent or any tournament organizer.

## The game

Arena of Valor (Liên Quân Mobile, RoV, 傳說對決), its heroes, skins, items, icons, maps, screens, names and texts belong to
Garena, Tencent and their partners. The site shows them to describe the game. In this repository that concerns:

- names, descriptions and figures of the game in the database migrations (`backend/*/src/main/resources/db/migration/`), in
  `backend/wiki-service/scripts/dev/skill-summaries/`, in `research/` and in the language files of the apps;
- the shapes of the game's digits and role names that the ranking reader compares with: `research/ranking-reader/glyphs.npz`
  and `research/ranking-reader/roles/`.

Pictures of the game are not in the repository. The code names the addresses of some of them on img.athahub.com, such as the
publisher's esports roadmap (`frontend/apps/aov-stream/src/lib/roadmaps.ts`): an address gives you no right to the picture.

The names and logos of teams, tournaments, organizers and channels belong to their owners as well.

## Photos of people

The repository holds none. The portraits of casters and hosts whose addresses stand in
`frontend/apps/aov-stream/src/features/tournaments/components/voice-photos.ts` are cut from Garena's broadcast of the Valor
Awards X. They belong to the broadcaster and show real people: do not reuse them.

## Data from other wikis

| Source | Where | Licence |
|---|---|---|
| [Liquipedia](https://liquipedia.net/honorofkings/Main_Page) | Tournament, roster and video facts in `backend/community-service/src/main/resources/db/migration/`; `research/hero-old-art/`, `research/team-old-logos/`, `research/warehouse/enchantment-translations-en.json` | Text under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/); images are not included |
| [Liên Quân Mobile Wiki on Fandom](https://arenaofvalor.fandom.com/vi/wiki/) | `frontend/apps/aov-wiki/src/lib/battle-pass-seasons.ts` | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

If you reuse these parts, credit the source and keep its licence.

`backend/wiki-service/src/main/resources/reader-region/address-ranges.txt` lists network addresses of three countries from
the [iptoasn-country](https://github.com/sapics/ip-location-db) table, which is in the public domain
([PDDL 1.0](https://opendatacommons.org/licenses/pddl/1-0/)).

`frontend/apps/aov-wiki/src/features/matchups/matchups.json` counts in the tier list, the counters and the difficulty of
heroes that QZADD gathered from professional and top-ranked players in Thailand (November 2026). Only the judgements are
taken, no pictures, and the page names QZADD as their source.

## Drawings, fonts and code by others

| Work | Where | Licence |
|---|---|---|
| [Game Icons](https://game-icons.net) by Lorc, Delapouite and contributors | `frontend/packages/ui/src/lib/game-icon-paths.ts`, `gameplay-art.svg` and `trait-art.svg` in `frontend/packages/ui/src/assets/`; some shapes are changed, and `shield-breaker` is drawn for this project | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| [flag-icons](https://github.com/lipis/flag-icons) | `frontend/packages/ui/src/assets/reference-flags/`, `frontend/apps/aov-wiki/public/icons/flags/` | MIT, [text](frontend/packages/ui/src/assets/reference-flags/LICENSE.flag-icons) |
| [Simple Icons](https://simpleicons.org) | `frontend/packages/ui/src/assets/social/`, `frontend/apps/admin-aov/src/features/community/social-logos/` | CC0 1.0, text beside the files; the marks stay trademarks of their owners |
| [Be Vietnam Pro](https://github.com/bettergui/BeVietnamPro) | `fonts/` of the login themes in `backend/wiki-service/infra/local/keycloak-themes/` | SIL OFL 1.1, text beside the files |
| [shadcn/ui](https://ui.shadcn.com) | Base components in `frontend/packages/ui/src/components/` | MIT, [text](frontend/packages/ui/LICENSE.shadcn-ui) |
| Maven Wrapper | `backend/*/mvnw`, `backend/*/mvnw.cmd` | Apache-2.0 |
| Google's "G" | `google.svg` in the login theme and in Admin | Trademark of Google, shown on its sign-in button |

Libraries installed by Maven, pnpm, npm and pip keep their own licences.

## The AthaHub name and logo

The name AthaHub, the mole (`mole-logo-v4*.png`, `mole.png`), the owl (`stream-owl.svg`, `owl.svg`) and the shield
(`aov-mark.svg`) are not under the AGPL. You may say that your project is based on AthaHub. A site you run from this code needs
its own name and logo, so that readers do not take it for this one.

## Additional permission under section 7 of the AGPL

If you modify this program, or any covered work, by linking or combining it with a library under the Eclipse Public
License, version 1.0 or 2.0 (such as AspectJ Weaver, which Spring brings in), or a modified version of that library, the
licensors of this program grant you additional permission to convey the resulting work.

## You own something here?

If something of yours should be corrected, credited in another way or taken out, please
[open an issue](https://github.com/TH-NDang/aov-project/issues/new/choose) or write through the contact page of
[athahub.com](https://athahub.com). It will be handled first.
