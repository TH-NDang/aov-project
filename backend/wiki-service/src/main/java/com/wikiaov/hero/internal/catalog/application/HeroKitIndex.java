package com.wikiaov.hero.internal.catalog.application;

import com.wikiaov.hero.internal.application.response.HeroKitsView;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.hero.internal.domain.HeroKits;
import com.wikiaov.hero.internal.domain.HeroKits.Kit;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.forms.domain.HeroFormStructure.Form;
import com.wikiaov.hero.internal.profile.persistence.HeroProfileSnapshots;
import com.wikiaov.hero.internal.skills.persistence.HeroSkillSnapshots;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the kit of every hero readers see in a market today says about the damage it deals (ADR-054), so the places
 * where builds are entered can warn about items that do not suit the hero. A hero that holds forms is listed with
 * what any of its forms does, next to the forms themselves, because builds may name either.
 */
@Service
@Transactional(readOnly = true)
public class HeroKitIndex {
    private final HeroQueries queries;
    private final HeroSkillSnapshots skills;
    private final HeroProfileSnapshots profiles;
    private final HeroForms forms;

    public HeroKitIndex(HeroQueries queries, HeroSkillSnapshots skills, HeroProfileSnapshots profiles,
            HeroForms forms) {
        this.queries = queries;
        this.skills = skills;
        this.profiles = profiles;
        this.forms = forms;
    }

    public HeroKitsView read(String region) {
        var structure = forms.structure();
        var published = queries.published(region);

        List<Entry> entries = new ArrayList<>();
        published.forEach((hero, revision) -> entries.add(new Entry(hero.getId(), hero.getCode(),
                revision.sections().get(HeroSection.PROFILE), revision.sections().get(HeroSection.SKILLS))));
        var kits = skills.contents(ids(entries.stream().map(Entry::skillsId).toList()));
        var roles = profiles.contents(ids(entries.stream().map(Entry::profileId).toList()));

        Map<UUID, Kit> kitOf = new HashMap<>();
        Map<UUID, Set<Role>> rolesOf = new HashMap<>();
        entries.forEach(entry -> {
            var content = entry.skillsId() == null ? null : kits.get(entry.skillsId());
            kitOf.put(entry.heroId(), HeroKits.read(content == null ? List.of() : content.skills()));
            var profile = entry.profileId() == null ? null : roles.get(entry.profileId());
            rolesOf.put(entry.heroId(), profile == null ? Set.of() : profile.roles());
        });

        return new HeroKitsView(region, entries.stream().map(entry -> {
            var members = structure.formsOf(entry.heroId()).stream().map(Form::heroId)
                    .filter(kitOf::containsKey).toList();
            Kit kit = members.isEmpty()
                    ? kitOf.get(entry.heroId())
                    : Kit.union(members.stream().map(kitOf::get).toList());
            Set<Role> heroRoles = EnumSet.noneOf(Role.class);
            heroRoles.addAll(rolesOf.get(entry.heroId()));
            members.forEach(member -> heroRoles.addAll(rolesOf.get(member)));
            return new HeroKitsView.Hero(entry.heroId(), entry.code(),
                    heroRoles.stream().map(Role::name).toList(), kit.attackScaling(), kit.magicScaling(),
                    kit.physicalDamage(), kit.magicDamage(), kit.trueDamage());
        }).toList());
    }

    private static Set<UUID> ids(List<UUID> ids) {
        Set<UUID> result = new HashSet<>(ids);
        result.remove(null);
        return result;
    }

    private record Entry(
            UUID heroId,
            String code,
            @Nullable UUID profileId,
            @Nullable UUID skillsId
    ) {
    }
}
