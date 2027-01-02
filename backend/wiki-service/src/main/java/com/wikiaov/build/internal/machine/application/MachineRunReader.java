package com.wikiaov.build.internal.machine.application;

import com.wikiaov.build.BuildReference;
import com.wikiaov.build.BuildReferenceKind;
import com.wikiaov.build.internal.application.BuildErrorCode;
import com.wikiaov.build.internal.application.BuildReferences;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ImportRun;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ImportedBuild;
import com.wikiaov.build.internal.machine.domain.BuildPlace;
import com.wikiaov.build.internal.machine.domain.DamageKind;
import com.wikiaov.build.internal.machine.domain.ItemNote;
import com.wikiaov.build.internal.machine.domain.MadeBuild;
import com.wikiaov.platform.ApiException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Turns an imported run into one named by identifier; an unknown code or an item used twice rejects all of it. */
@Component
class MachineRunReader {
    private final BuildReferences references;

    MachineRunReader(BuildReferences references) {
        this.references = references;
    }

    /** One way to play a hero, ready to be stored. */
    record ReadBuild(
            UUID heroId,
            DamageKind damageKind,
            BuildPlace place,
            MadeBuild made
    ) {
    }

    /** The whole run, ready to be stored. */
    record ReadRun(
            List<ItemNote> items,
            List<ReadBuild> builds
    ) {
    }

    ReadRun read(ImportRun request) {
        var codes = resolve(request);

        record Way(
                UUID heroId,
                DamageKind damageKind,
                BuildPlace place
        ) {
        }
        Set<Way> ways = new HashSet<>();
        for (var build : request.builds()) {
            if (!ways.add(new Way(codes.hero(build.hero()), build.damageKind(), build.place()))) {
                throw invalid("Hero " + build.hero() + " has two builds for one way to play.");
            }
            if (build.picks().stream().map(pick -> codes.item(pick.item())).distinct().count() < build.picks().size()) {
                throw invalid("The build of " + build.hero() + " holds an item twice.");
            }
        }

        if (request.items().stream().map(item -> codes.item(item.item())).distinct().count() < request.items().size()) {
            throw invalid("An item is described twice.");
        }

        return new ReadRun(
                request.items().stream().map(item -> new ItemNote(codes.item(item.item()), item.fresh(), item.part(),
                        item.suits(), item.guards(), item.use())).toList(),
                request.builds().stream().map(build -> new ReadBuild(codes.hero(build.hero()), build.damageKind(),
                        build.place(), made(build, codes))).toList());
    }

    private static MadeBuild made(ImportedBuild build, Codes codes) {
        var kit = build.kit();
        return new MadeBuild(new MadeBuild.Kit(kit.basicShare(), kit.ranged(), kit.healthScales()),
                build.ownBuilds(), build.like().stream().map(codes::hero).toList(),
                build.previous().stream().map(codes::item).toList(),
                build.picks().stream().map(pick -> new MadeBuild.Pick(codes.item(pick.item()), pick.fresh(),
                        pick.ownCount(), pick.ownTotal(),
                        pick.like().stream().map(use -> new MadeBuild.LikeUse(codes.hero(use.hero()), use.count(),
                                use.total())).toList(),
                        pick.damage(), pick.toughness(), pick.sources(),
                        pick.next().stream().map(runner -> new MadeBuild.Runner(codes.item(runner.item()),
                                runner.damage(), runner.toughness(), runner.share())).toList(),
                        pick.rankBefore(), pick.rankAfter())).toList(),
                build.tries().stream().map(trial -> new MadeBuild.Trial(codes.item(trial.item()),
                        codes.item(trial.replaces()), trial.rankBefore(), trial.rankAfter(), trial.damage(),
                        trial.toughness())).toList(),
                build.swaps().stream().map(swap -> new MadeBuild.Swap(swap.against(), codes.item(swap.out()),
                        codes.item(swap.in()), swap.damage(), swap.toughness())).toList());
    }

    private Codes resolve(ImportRun request) {
        Set<String> heroes = new TreeSet<>(), items = new TreeSet<>();
        request.items().forEach(item -> items.add(item.item()));
        for (var build : request.builds()) {
            heroes.add(build.hero());
            heroes.addAll(build.like());
            items.addAll(build.previous());
            for (var pick : build.picks()) {
                items.add(pick.item());
                pick.like().forEach(use -> heroes.add(use.hero()));
                pick.next().forEach(runner -> items.add(runner.item()));
            }
            for (var trial : build.tries()) {
                items.add(trial.item());
                items.add(trial.replaces());
            }
            for (var swap : build.swaps()) {
                items.add(swap.out());
                items.add(swap.in());
            }
        }

        Map<String, List<String>> unknown = new TreeMap<>();
        var codes = new Codes(idsOf(BuildReferenceKind.HERO, heroes, unknown),
                idsOf(BuildReferenceKind.ITEM, items, unknown));
        if (!unknown.isEmpty()) {
            throw new ApiException(BuildErrorCode.BUILD_INVALID, "Unknown codes: " + unknown + ".",
                    Map.of("unknownCodes", unknown));
        }
        return codes;
    }

    private Map<String, UUID> idsOf(BuildReferenceKind kind, Set<String> codes, Map<String, List<String>> unknown) {
        Map<String, BuildReference> found = references.byCodes(kind, codes);
        var absent = codes.stream().filter(code -> !found.containsKey(code)).toList();
        if (!absent.isEmpty()) {
            unknown.put(kind.name(), absent);
        }

        Map<String, UUID> ids = new HashMap<>();
        found.forEach((code, reference) -> ids.put(code, reference.id()));
        return ids;
    }

    private record Codes(
            Map<String, UUID> heroes,
            Map<String, UUID> items
    ) {
        UUID hero(String code) {
            return heroes.get(code);
        }

        UUID item(String code) {
            return items.get(code);
        }
    }

    private static ApiException invalid(String detail) {
        return new ApiException(BuildErrorCode.BUILD_INVALID, detail);
    }
}
