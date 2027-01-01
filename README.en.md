# AthaHub

[Tiếng Việt](README.md)

A site by and for players of Arena of Valor (Liên Quân Mobile): heroes, skins, items and patch notes, with the schedules,
results and statistics of its tournaments. The beta is planned for 12 January 2027 at [athahub.com](https://athahub.com).

> AthaHub is made by fans. It is **not affiliated with or endorsed by Garena, Tencent or any tournament organizer**. The
> game's names, images and texts belong to their owners.

## What is here

| Folder | What it holds |
|---|---|
| [`frontend/`](frontend/README.md) | Three React + TypeScript apps: `aov-wiki` (the handbook), `aov-stream` (tournaments, community), `admin-aov` (editing) |
| [`backend/`](backend/README.md) | Two Java 21 + Spring Boot services: `wiki-service` (game data), `community-service` (tournaments, community) |
| [`infra/`](infra/README.md) | Docker Compose for the whole stack on one machine |
| [`research/`](research) | Python and Node tools that import and check data |

This repository holds code only. The site's pictures, videos and data are not in it, so a copy you run is nearly empty.
Most guides are in Vietnamese; code, comments and commit messages are in English.

## Try it

To look at the interface you need Node.js 22.12 or later and pnpm 11:

```sh
cd frontend
pnpm install
pnpm dev:wiki      # http://localhost:5173
pnpm dev:stream    # http://localhost:5174
```

The pages open without a backend, but their lists will say that they could not load. For data, also run
[wiki-service](backend/wiki-service/README.md) and [community-service](backend/community-service/README.md), which need
Docker and JDK 21. For the whole stack, see [`infra/`](infra/README.md).

## Contributing

Corrections of data, bug reports and code are all welcome: see [CONTRIBUTING.md](CONTRIBUTING.md#english). For a security
problem, please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Licence

The code is under the [GNU AGPL-3.0](LICENSE). You may use, change and share it, also to earn money. In return, if you
distribute a changed version or run one as a website for others, you must offer them its source under the same licence.

The licence does **not** cover the game's images, names and texts, team and tournament logos, data taken from Liquipedia,
or the AthaHub name and logo. [NOTICE.md](NOTICE.md) says who owns each part and under which licence it is.
