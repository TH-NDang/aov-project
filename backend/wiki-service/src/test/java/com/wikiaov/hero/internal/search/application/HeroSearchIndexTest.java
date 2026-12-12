package com.wikiaov.hero.internal.search.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anySet;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.badges.domain.SkinBadgeGroupKind;
import com.wikiaov.hero.internal.catalog.application.HeroQueries;
import com.wikiaov.hero.internal.domain.HeroContent.Cause;
import com.wikiaov.hero.internal.domain.HeroContent.Effect;
import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.profile.persistence.HeroProfileSnapshots;
import com.wikiaov.hero.internal.skills.application.SkillLibraryIcons;
import com.wikiaov.hero.internal.skills.persistence.HeroSkillSnapshots;
import com.wikiaov.hero.internal.skins.application.PublicSkinCatalog;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.RevisionState;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HeroSearchIndexTest {
    private final HeroQueries queries = mock(HeroQueries.class);
    private final HeroSkillSnapshots skills = mock(HeroSkillSnapshots.class);
    private final HeroProfileSnapshots profiles = mock(HeroProfileSnapshots.class);
    private final SkillLibraryIcons libraryIcons = mock(SkillLibraryIcons.class);
    private final PublicSkinCatalog skins = mock(PublicSkinCatalog.class);
    private final MediaAssets media = mock(MediaAssets.class);
    private final HeroSearchIndex index = new HeroSearchIndex(queries, skills, profiles, libraryIcons, skins, media);

    @Test
    void listsEveryHerosSkinsAndNamedSkillsInTheReadersLanguageByHeroCode() {
        var zata = hero("zata");
        var airi = hero("airi");
        Map<HeroIdentity, HeroRevisionView> published = new LinkedHashMap<>();
        published.put(zata.identity(), zata.revision());
        published.put(airi.identity(), airi.revision());
        when(queries.published("VN")).thenReturn(published);
        UUID ownIcon = UUID.randomUUID();
        UUID libraryIcon = UUID.randomUUID();
        var passive = skill("airi-passive", SkillKind.PASSIVE, 0, null, "Nội tại Airi", "Airi passive");
        var first = skill("skill-1-1", SkillKind.ACTIVE, 1, ownIcon, "Phi tiêu", "Shuriken");
        var fromLibrary = skill("skill-3-1", SkillKind.ACTIVE, 3, null, "Lôi điểu", "Thunder bird");
        when(skills.contents(Set.of(airi.skillsId(), zata.skillsId()))).thenReturn(Map.of(
                airi.skillsId(), new Skills(List.of(fromLibrary, first, passive), List.of()),
                zata.skillsId(), new Skills(List.of(), List.of())));
        when(profiles.contents(Set.of(airi.profileId(), zata.profileId()))).thenReturn(Map.of(
                airi.profileId(), profile(new ProfileTranslation("vi-VN", "Airi", null, null, null)),
                zata.profileId(), profile(new ProfileTranslation("en-US", "Zata", null, null, null))));
        var skin = new HeroSearchIndexView.Skin("airi-ninja-1", "Ninja", "a-vn-2", "rank-a", null, null);
        var group = new PublicSkinCatalogView.Group("rank-a", SkinBadgeGroupKind.RANK, "A");
        when(skins.searchIndex("VN", "vi-VN")).thenReturn(new PublicSkinCatalog.SearchSkins(
                Map.of(airi.identity().getId(), List.of(skin), zata.identity().getId(), List.of()), List.of(group)));
        when(libraryIcons.forHeroes(anyMap()))
                .thenReturn(Map.of(airi.identity().getId(), Map.of(fromLibrary.skillKey(), libraryIcon)));
        when(media.findAll(Set.of(ownIcon, libraryIcon)))
                .thenReturn(Map.of(ownIcon, asset(ownIcon), libraryIcon, asset(libraryIcon)));

        var result = index.read("VN", "vi-VN");

        assertThat(result.groups()).containsExactly(group);
        assertThat(result.heroes()).singleElement().satisfies(hero -> {
            assertThat(hero.code()).isEqualTo("airi");
            assertThat(hero.name()).isEqualTo("Airi");
            assertThat(hero.skins()).containsExactly(skin);
            assertThat(hero.skills()).containsExactly(
                    new HeroSearchIndexView.Skill("airi-passive", 0, "Nội tại Airi", null),
                    new HeroSearchIndexView.Skill("skill-1-1", 1, "Phi tiêu", url(ownIcon)),
                    new HeroSearchIndexView.Skill("skill-3-1", 3, "Lôi điểu", url(libraryIcon)));
        });
    }

    @Test
    void namesAHeroByItsCodeWhenItsProfileHasNoName() {
        var hero = hero("dirak");
        when(queries.published("VN")).thenReturn(Map.of(hero.identity(), hero.revision()));
        when(skills.contents(Set.of(hero.skillsId()))).thenReturn(Map.of(hero.skillsId(),
                new Skills(List.of(skill("skill-1-1", SkillKind.ACTIVE, 1, null, "Cầu lửa", "Fireball")), List.of())));
        when(profiles.contents(anySet())).thenReturn(Map.of());
        when(skins.searchIndex("VN", "en-US")).thenReturn(new PublicSkinCatalog.SearchSkins(Map.of(), List.of()));
        when(libraryIcons.forHeroes(anyMap())).thenReturn(Map.of());
        when(media.findAll(Set.of())).thenReturn(Map.of());

        var result = index.read("VN", "en-US");

        assertThat(result.heroes()).singleElement().satisfies(entry -> {
            assertThat(entry.name()).isEqualTo("dirak");
            assertThat(entry.skills()).extracting(HeroSearchIndexView.Skill::name).containsExactly("Fireball");
        });
    }

    @Test
    void refusesALocaleThatIsNotCanonicalBeforeReadingAnything() {
        assertThatThrownBy(() -> index.read("VN", "vi_vn")).isInstanceOf(ApiException.class);

        verifyNoInteractions(queries, skills, profiles, skins, media);
    }

    @Test
    void placesASkillByTheSlotItsSourceGaveItThenByItsKey() {
        var passive = skill("capture-passive", SkillKind.PASSIVE, 0, null, "Nội tại", "Passive");
        var sourced = new Skill("skill-1-2", SkillKind.ACTIVE, null, 1, null,
                List.of(new SkillTranslation("vi-VN", "Chém", "")),
                List.of(new Effect("SOURCE_SNAPSHOT", Map.of("sourceSlot", 2))));
        var named = new Skill("skill-2-1", SkillKind.ACTIVE, null, 2, null,
                List.of(new SkillTranslation("vi-VN", "Lướt", "")),
                List.of(new Effect("SOURCE_SNAPSHOT", Map.of("sourceSlot", "skill_3"))));
        var captured = skill("capture-skill-3", SkillKind.ACTIVE, 2, null, "Cuối", "Ultimate");
        var unknown = skill("spin", SkillKind.OTHER, 3, null, "Xoay", "Spin");
        var zero = skill("skill-0-1", SkillKind.ACTIVE, 4, null, "Khác", "Other");

        assertThat(HeroSearchIndex.slot(passive)).isZero();
        assertThat(HeroSearchIndex.slot(sourced)).isEqualTo(2);
        assertThat(HeroSearchIndex.slot(named)).isEqualTo(3);
        assertThat(HeroSearchIndex.slot(captured)).isEqualTo(3);
        assertThat(HeroSearchIndex.slot(unknown)).isNull();
        assertThat(HeroSearchIndex.slot(zero)).isNull();
    }

    private static Skill skill(String key, SkillKind kind, int order, UUID icon, String vietnamese, String english) {
        return new Skill(key, kind, null, order, icon, List.of(new SkillTranslation("vi-VN", vietnamese, ""),
                new SkillTranslation("en-US", english, "")), List.of());
    }

    private static Profile profile(ProfileTranslation translation) {
        return new Profile(List.of(translation), Set.of(Role.MAGE), List.of());
    }

    private static MediaAssetReference asset(UUID id) {
        return new MediaAssetReference(id, MediaSemanticType.HERO_SKILL_ICON, MediaAssetState.ACTIVE,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 128, 128, url(id)));
    }

    private static String url(UUID id) {
        return "https://img.example.test/assets/" + id + ".png";
    }

    private static Fixture hero(String code) {
        var identity = new HeroIdentity();
        identity.setId(UUID.randomUUID());
        identity.setCode(code);
        UUID profileId = UUID.randomUUID();
        UUID skillsId = UUID.randomUUID();
        var revision = new HeroRevisionView(UUID.randomUUID(), identity.getId(), UUID.randomUUID(), 1,
                RevisionState.PUBLISHED, 1, 1L, Instant.parse("2026-12-01T00:00:00Z"), Cause.DATA_BASELINE, null,
                null, Map.of(HeroSection.PROFILE, profileId, HeroSection.SKILLS, skillsId));
        return new Fixture(identity, revision, profileId, skillsId);
    }

    private record Fixture(
            HeroIdentity identity,
            HeroRevisionView revision,
            UUID profileId,
            UUID skillsId
    ) {
    }
}
