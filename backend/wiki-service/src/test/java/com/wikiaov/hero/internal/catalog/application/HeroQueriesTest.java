package com.wikiaov.hero.internal.catalog.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import com.wikiaov.hero.internal.application.response.HeroListView;
import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.persistence.HeroStore;
import com.wikiaov.hero.internal.authoring.persistence.entity.HeroIdentity;
import com.wikiaov.hero.internal.change.application.HeroSkillTextReading;
import com.wikiaov.hero.internal.change.persistence.HeroPatchHistory;
import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.Cause;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Role;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillKind;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroContent.Skins;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.forms.application.HeroForms;
import com.wikiaov.hero.internal.forms.domain.HeroFormStructure;
import com.wikiaov.hero.internal.ratings.persistence.HeroRatingSnapshots;
import com.wikiaov.hero.internal.sections.persistence.HeroSections;
import com.wikiaov.hero.internal.skills.application.SkillLibraryIcons;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaCredit;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import com.wikiaov.platform.RevisionState;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class HeroQueriesTest {
    private final HeroStore store = mock(HeroStore.class);
    private final HeroSections sections = mock(HeroSections.class);
    private final GameplayContexts contexts = mock(GameplayContexts.class);
    private final MediaAssets media = mock(MediaAssets.class);
    private final Instant at = Instant.parse("2026-10-20T00:00:00Z");
    private final GameplayContext context = new GameplayContext(UUID.randomUUID(), "VN", UUID.randomUUID(),
            "aov-standard", UUID.randomUUID(), "2026-10-15", UUID.randomUUID(), 2, at);
    private final HeroForms forms = mock(HeroForms.class);
    private final HeroPatchHistory history = mock(HeroPatchHistory.class);
    private final HeroRatingSnapshots ratings = mock(HeroRatingSnapshots.class);
    private final HeroQueries queries = new HeroQueries(store, sections, contexts, media,
            Clock.fixed(at, ZoneOffset.UTC), forms, mock(SkillLibraryIcons.class),
            new HeroReadMoments(contexts, history), ratings, new HeroSkillTextReading(history));

    @BeforeEach
    void resolvePublishedContext() {
        when(contexts.resolve("VN", at)).thenReturn(context);
        when(forms.structure()).thenReturn(new HeroFormStructure(List.of()));
        // The batch reads answer from the per-hero stubs, so a test can change one hero's revision or content alone.
        when(store.revisions(anyCollection())).thenAnswer(call -> call.<Collection<UUID>>getArgument(0).stream()
                .flatMap(id -> store.revisions(id).stream()).toList());
        when(sections.contents(any(), anyCollection())).thenAnswer(call -> {
            HeroSection section = call.getArgument(0);
            Map<UUID, Object> contents = new HashMap<>();
            for (UUID id : call.<Collection<UUID>>getArgument(1)) {
                contents.put(id, sections.content(section, id));
            }
            return contents;
        });
    }

    @Test
    void theListReadsEveryRevisionAndEveryProfileInOneBatchWhicheverPageIsAsked() {
        var airi = hero("airi", Map.of());
        var baldum = hero("baldum", Map.of());
        var dirak = hero("dirak", Map.of());
        when(store.heroes(false)).thenReturn(List.of(airi.identity(), baldum.identity(), dirak.identity()));
        clearInvocations(store, sections);

        var result = queries.list("VN", "vi-VN", 2, 1, "", null, "code,asc", null, null, false, false);

        assertThat(items(result)).singleElement().satisfies(item -> assertThat(item).containsEntry("code", "dirak"));
        verify(store, times(1)).revisions(anyCollection());
        verify(sections, times(1)).contents(eq(HeroSection.PROFILE), anyCollection());
        verify(sections, times(1)).contents(eq(HeroSection.MEDIA_BINDINGS), anyCollection());
    }

    @Test
    void thePublishedHeroesOfAMarketAreReadWithOneRevisionQuery() {
        var airi = hero("airi", Map.of());
        var baldum = hero("baldum", Map.of());
        var ids = List.of(airi.identity().getId(), baldum.identity().getId());
        when(store.heroes(false)).thenReturn(List.of(airi.identity(), baldum.identity()));
        var revisions = ids.stream().flatMap(id -> store.revisions(id).stream()).toList();
        doReturn(revisions).when(store).revisions(ids);
        clearInvocations(store);

        var published = queries.published("VN");

        assertThat(published.keySet()).containsExactly(airi.identity(), baldum.identity());
        verify(store).revisions(ids);
        verify(store, never()).revisions(any(UUID.class));
    }

    @Test
    void hydratesOnlySelectedPageAndBatchesHeadAndPortraitTogether() {
        var first = hero("airi", Map.of());
        UUID headId = UUID.randomUUID();
        UUID portraitId = UUID.randomUUID();
        UUID splashId = UUID.randomUUID();
        var selected = hero("baldum", Map.of(MediaRole.HEAD, headId, MediaRole.PORTRAIT, portraitId,
                MediaRole.SPLASH, splashId));
        var last = hero("dirak", Map.of());
        when(store.heroes(false)).thenReturn(List.of(first.identity(), selected.identity(), last.identity()));
        var head = asset(headId, MediaSemanticType.HERO_HEAD, MediaAssetState.ACTIVE);
        var portrait = asset(portraitId, MediaSemanticType.HERO_PORTRAIT, MediaAssetState.ACTIVE);
        when(media.findAll(Set.of(headId, portraitId))).thenReturn(Map.of(headId, head, portraitId, portrait));

        var result = queries.list("VN", "en-US", 1, 1, "", null, "code,asc", null, null, false, false);

        assertThat(items(result)).singleElement().satisfies(item -> assertThat(item)
                .containsEntry("id", selected.identity().getId())
                .containsEntry("code", "baldum")
                .containsEntry("name", "baldum")
                .containsEntry("actualLocale", "vi-VN")
                .containsEntry("head", head)
                .containsEntry("portrait", portrait)
                .doesNotContainKey("splash"));
        assertThat(result.page().totalElements()).isEqualTo(3);
        assertThat(result.page().totalPages()).isEqualTo(3);
        assertThat(result.context().region()).isEqualTo("VN");
        assertThat(result.context().requestedLocale()).isEqualTo("en-US");
        verify(sections).content(HeroSection.MEDIA_BINDINGS, selected.bindingsId());
        verify(sections, never()).content(HeroSection.MEDIA_BINDINGS, first.bindingsId());
        verify(sections, never()).content(HeroSection.MEDIA_BINDINGS, last.bindingsId());
        verify(sections, never()).content(eq(HeroSection.SKILLS), any());
        verify(sections, never()).content(eq(HeroSection.SKINS), any());
        verify(media).findAll(Set.of(headId, portraitId));
        verifyNoMoreInteractions(media);
    }

    @Test
    void aListedHeroDrawnByItsPortraitLeavesTheHeadsCreditsToItsOwnPage() {
        UUID headId = UUID.randomUUID();
        UUID portraitId = UUID.randomUUID();
        UUID lonelyHeadId = UUID.randomUUID();
        var pictured = hero("airi", Map.of(MediaRole.HEAD, headId, MediaRole.PORTRAIT, portraitId));
        var headOnly = hero("baldum", Map.of(MediaRole.HEAD, lonelyHeadId));
        when(store.heroes(false)).thenReturn(List.of(pictured.identity(), headOnly.identity()));
        var head = credited(headId, MediaSemanticType.HERO_HEAD);
        var portrait = credited(portraitId, MediaSemanticType.HERO_PORTRAIT);
        var lonelyHead = credited(lonelyHeadId, MediaSemanticType.HERO_HEAD);
        when(media.findAll(Set.of(headId, portraitId, lonelyHeadId)))
                .thenReturn(Map.of(headId, head, portraitId, portrait, lonelyHeadId, lonelyHead));

        var listed = items(queries.list("VN", "vi-VN", 0, 10, "", null, "code,asc", null, null, false, false));

        var first = listed.get(0);
        assertThat(((MediaAssetReference) first.get("head")).currentVersion().sources()).isEmpty();
        assertThat(((MediaAssetReference) first.get("head")).currentVersion().url())
                .isEqualTo(head.currentVersion().url());
        assertThat(first).containsEntry("portrait", portrait);
        assertThat(listed.get(1)).containsEntry("head", lonelyHead);
    }

    @Test
    void omitsAbsentMissingAndUnusablePortraitsWithoutRelabelingHead() {
        UUID headId = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();
        UUID blockedId = UUID.randomUUID();
        UUID incompleteId = UUID.randomUUID();
        var absent = hero("airi", Map.of(MediaRole.HEAD, headId));
        var missing = hero("baldum", Map.of(MediaRole.HEAD, headId, MediaRole.PORTRAIT, missingId));
        var blocked = hero("dirak", Map.of(MediaRole.HEAD, headId, MediaRole.PORTRAIT, blockedId));
        var incomplete = hero("errol", Map.of(MediaRole.HEAD, headId, MediaRole.PORTRAIT, incompleteId));
        when(store.heroes(false))
                .thenReturn(List.of(absent.identity(), missing.identity(), blocked.identity(), incomplete.identity()));
        var head = asset(headId, MediaSemanticType.HERO_HEAD, MediaAssetState.ACTIVE);
        var blockedPortrait = asset(blockedId, MediaSemanticType.HERO_PORTRAIT, MediaAssetState.BLOCKED);
        var incompletePortrait = new MediaAssetReference(incompleteId, MediaSemanticType.HERO_PORTRAIT,
                MediaAssetState.ACTIVE, null);
        when(media.findAll(Set.of(headId, missingId, blockedId, incompleteId)))
                .thenReturn(Map.of(headId, head, blockedId, blockedPortrait, incompleteId, incompletePortrait));

        var result = queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", null, null, false, false);

        assertThat(items(result)).hasSize(4).allSatisfy(item -> assertThat(item)
                .containsEntry("head", head).doesNotContainKey("portrait"));
        verify(media).findAll(Set.of(headId, missingId, blockedId, incompleteId));
        verifyNoMoreInteractions(media);
    }

    @Test
    void doesNotReadMediaForAnOutOfRangePage() {
        var hero = hero("airi", Map.of(MediaRole.HEAD, UUID.randomUUID()));
        when(store.heroes(false)).thenReturn(List.of(hero.identity()));

        var result = queries.list("VN", "vi-VN", 1, 20, "", null, "code,asc", null, null, false, false);

        assertThat(items(result)).isEmpty();
        assertThat(result.page().totalElements()).isEqualTo(1);
        assertThat(result.page().totalPages()).isEqualTo(1);
        verify(sections, never()).content(HeroSection.MEDIA_BINDINGS, hero.bindingsId());
        verifyNoInteractions(media);
    }

    @Test
    void historicalSeasonDoesNotClaimAnUnscopedHeroWasPresentUnlessOptedIn() {
        var hero = hero("airi", Map.of());
        var season = UUID.randomUUID();
        when(contexts.resolveCatalog("VN", at, season, null)).thenReturn(context);
        when(store.heroes(false)).thenReturn(List.of(hero.identity()));

        assertThat(items(queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", season, null, false, false)))
                .isEmpty();
        assertThat(items(queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", season, null, true, false)))
                .singleElement().satisfies(item -> assertThat(item).containsEntry("unscopedBaseline", true));
        verify(contexts, times(2)).resolveCatalog("VN", at, season, null);
    }

    @Test
    void historicalPatchNamesTheLaterObservationAndLeavesOutAHeroIntroducedAfterIt() {
        UUID earlier = UUID.randomUUID();
        var season = UUID.randomUUID();
        var selected = new GameplayContext(context.regionId(), "VN", context.rulesetId(), "aov-standard",
                UUID.randomUUID(), "2026-09-29", earlier, 1, at);
        var veteran = hero("airi", Map.of());
        var newcomer = hero("evita", Map.of());
        when(contexts.resolveCatalog("VN", at, season, earlier)).thenReturn(selected);
        when(contexts.rulesetVariants(context.rulesetId()))
                .thenReturn(List.of(variant(earlier, 1), variant(context.patchVariantId(), 2)));
        when(contexts.patchCode(context.patchVariantId())).thenReturn("2026-10-15");
        when(history.introductions()).thenReturn(Map.of(newcomer.identity().getId(), context.patchVariantId()));
        when(store.heroes(false)).thenReturn(List.of(veteran.identity(), newcomer.identity()));
        observeAt(veteran, context.patchVariantId());
        observeAt(newcomer, context.patchVariantId());

        var result = queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", season, earlier, false, false);

        assertThat(items(result)).singleElement().satisfies(item -> assertThat(item)
                .containsEntry("code", "airi")
                .containsEntry("laterObservation",
                        Map.of("patchVariantId", context.patchVariantId(), "patchCode", "2026-10-15")));
    }

    @Test
    void anOlderPatchNamesAHeroAndItsSkillsInTheLanguagesTranslatedSince() {
        UUID earlier = UUID.randomUUID();
        var selected = new GameplayContext(context.regionId(), "VN", context.rulesetId(), "aov-standard",
                UUID.randomUUID(), "2026-09-29", earlier, 1, at);
        when(contexts.resolveCatalog("VN", at, null, earlier)).thenReturn(selected);
        when(contexts.rulesetVariants(context.rulesetId()))
                .thenReturn(List.of(variant(earlier, 1), variant(context.patchVariantId(), 2)));
        var hero = hero("roxie", Map.of());
        UUID id = hero.identity().getId();
        when(store.heroes(false)).thenReturn(List.of(hero.identity()));
        when(store.requireHero(id)).thenReturn(hero.identity());
        var written = new SkillTranslation("vi-VN", "Ba lô lửa", "Gây 100 sát thương.");
        var old = revision(hero, earlier, List.of(new ProfileTranslation("vi-VN", "Roxie", null, null, null)),
                List.of(written));
        var now = revision(hero, context.patchVariantId(),
                List.of(new ProfileTranslation("vi-VN", "Roxie", null, "Đỡ đòn.", null),
                        new ProfileTranslation("zh-TW", "諾可西", null, "坦克。", null)),
                List.of(new SkillTranslation("vi-VN", "Ba lô lửa", "Gây 180 sát thương."),
                        new SkillTranslation("zh-TW", "烈焰背包", "造成180點傷害。")));
        when(store.revisions(id)).thenReturn(List.of(old, now));

        assertThat(items(queries.list("VN", "zh-TW", 0, 20, "", null, "code,asc", null, earlier, false, false)))
                .singleElement().satisfies(item -> assertThat(item).containsEntry("name", "諾可西")
                        .containsEntry("revisionId", old.id()));
        assertThat(skillShown(queries.detail(id, "VN", "zh-TW", false, null, earlier, false)))
                .extracting(HeroSectionPages.SkillContent::name, HeroSectionPages.SkillContent::description,
                        HeroSectionPages.SkillContent::actualLocale)
                .containsExactly("烈焰背包", "Gây 100 sát thương.", "vi-VN");

        clearInvocations(sections);
        assertThat(skillShown(queries.detail(id, "VN", "vi-VN", false, null, earlier, false)).name())
                .isEqualTo("Ba lô lửa");
        verify(sections, never()).content(HeroSection.SKILLS, now.sections().get(HeroSection.SKILLS));
    }

    @Test
    void currentCatalogNeverReadsALaterObservation() {
        var hero = hero("airi", Map.of());
        when(contexts.rulesetVariants(context.rulesetId()))
                .thenReturn(List.of(variant(context.patchVariantId(), 2), variant(UUID.randomUUID(), 3)));
        when(store.heroes(false)).thenReturn(List.of(hero.identity()));
        var scheduled = contexts.rulesetVariants(context.rulesetId()).get(1).id();
        observeAt(hero, scheduled);

        assertThat(items(queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", null, null, false, false))).isEmpty();
    }

    @Test
    @SuppressWarnings("unchecked")
    void everyHeroAndFormOnThePageCarriesItsDifficultyFromOneRatingsRead() {
        var airi = hero("airi", Map.of());
        var aya = hero("aya", Map.of());
        var ayaForm = hero("aya-sky", Map.of());
        var baldum = hero("baldum", Map.of());
        when(forms.structure()).thenReturn(new HeroFormStructure(List.of(
                new HeroFormStructure.Form(ayaForm.identity().getId(), aya.identity().getId(), "sky", 0))));
        when(store.heroes(false))
                .thenReturn(List.of(airi.identity(), aya.identity(), ayaForm.identity(), baldum.identity()));
        UUID airiRatings = rate(airi);
        UUID ayaRatings = rate(aya);
        UUID formRatings = rate(ayaForm);
        when(ratings.difficulties(Set.of(airiRatings, ayaRatings, formRatings))).thenReturn(Map.of(airiRatings,
                new BigDecimal("2.0"), ayaRatings, new BigDecimal("3.0"), formRatings, new BigDecimal("4.5")));

        var result = items(queries.list("VN", "vi-VN", 0, 20, "", null, "code,asc", null, null, false, false));

        assertThat(result).extracting(item -> item.get("code")).containsExactly("airi", "aya", "baldum");
        assertThat(result.get(0)).containsEntry("difficulty", new BigDecimal("2.0"));
        assertThat(result.get(1)).containsEntry("difficulty", new BigDecimal("3.0"));
        assertThat((List<Map<String, Object>>) result.get(1).get("forms")).singleElement()
                .satisfies(form -> assertThat(form).containsEntry("code", "aya-sky")
                        .containsEntry("difficulty", new BigDecimal("4.5")));
        assertThat(result.get(2)).containsEntry("difficulty", null);
        verify(ratings).difficulties(Set.of(airiRatings, ayaRatings, formRatings));
        verifyNoMoreInteractions(ratings);
    }

    /** Gives the hero's published revision an overview ratings section and returns its id. */
    private UUID rate(CatalogHero hero) {
        var revision = store.revisions(hero.identity().getId()).getFirst();
        UUID ratingsId = UUID.randomUUID();
        Map<HeroSection, UUID> withRatings = new HashMap<>(revision.sections());
        withRatings.put(HeroSection.OVERVIEW_RATINGS, ratingsId);
        when(store.revisions(hero.identity().getId())).thenReturn(List.of(new HeroRevisionView(revision.id(),
                revision.heroId(), revision.rulesetId(), 1, RevisionState.PUBLISHED, 1, 1L, at.minusSeconds(60),
                Cause.DATA_BASELINE, null, null, withRatings)));
        return ratingsId;
    }

    private void observeAt(CatalogHero hero, UUID variantId) {
        var revision = store.revisions(hero.identity().getId()).getFirst();
        when(store.revisions(hero.identity().getId())).thenReturn(List.of(new HeroRevisionView(revision.id(),
                revision.heroId(), revision.rulesetId(), 1, RevisionState.PUBLISHED, 1, 1L, at.minusSeconds(60),
                Cause.DATA_BASELINE, null, variantId, revision.sections())));
    }

    /** A published revision of the hero at a patch, with these texts of its profile and of its one skill. */
    private HeroRevisionView revision(CatalogHero hero, UUID variantId, List<ProfileTranslation> profile,
            List<SkillTranslation> skill) {
        UUID profileId = UUID.randomUUID();
        UUID skillsId = UUID.randomUUID();
        UUID skinsId = UUID.randomUUID();
        when(sections.content(HeroSection.PROFILE, profileId))
                .thenReturn(new Profile(profile, Set.of(Role.TANK), List.of()));
        when(sections.content(HeroSection.SKILLS, skillsId)).thenReturn(new Skills(
                List.of(new Skill("skill-2-1", SkillKind.ACTIVE, null, 1, null, skill, List.of())), List.of()));
        when(sections.content(HeroSection.SKINS, skinsId)).thenReturn(new Skins(List.of(), List.of()));
        return new HeroRevisionView(UUID.randomUUID(), hero.identity().getId(), context.rulesetId(), 1,
                RevisionState.PUBLISHED, 1, 1L, at.minusSeconds(60), Cause.GAME_PATCH, null, variantId,
                Map.of(HeroSection.PROFILE, profileId, HeroSection.SKILLS, skillsId, HeroSection.SKINS, skinsId,
                        HeroSection.MEDIA_BINDINGS, hero.bindingsId()));
    }

    @SuppressWarnings("unchecked")
    private static HeroSectionPages.SkillContent skillShown(Map<String, Object> detail) {
        var skills = (HeroSectionPages.SkillsContent) ((Map<String, Object>) detail.get("content")).get("skills");
        assertThat(skills.skills()).hasSize(1);
        return skills.skills().getFirst();
    }

    private PatchVariantReference variant(UUID id, long ordinal) {
        return new PatchVariantReference(id, UUID.randomUUID(), context.rulesetId(), null, ordinal, true);
    }

    private CatalogHero hero(String code, Map<MediaRole, UUID> assets) {
        var identity = new HeroIdentity();
        identity.setId(UUID.randomUUID());
        identity.setCode(code);
        UUID profileId = UUID.randomUUID();
        UUID bindingsId = UUID.randomUUID();
        var revision = new HeroRevisionView(UUID.randomUUID(), identity.getId(), context.rulesetId(), 1,
                RevisionState.PUBLISHED, 1, 1L, at.minusSeconds(60), Cause.DATA_BASELINE, null, null,
                Map.of(HeroSection.PROFILE, profileId, HeroSection.MEDIA_BINDINGS, bindingsId));
        when(store.revisions(identity.getId())).thenReturn(List.of(revision));
        when(sections.content(HeroSection.PROFILE, profileId)).thenReturn(new Profile(
                List.of(new ProfileTranslation("vi-VN", code, null, null, null)), Set.of(Role.WARRIOR), List.of()));
        when(sections.content(HeroSection.MEDIA_BINDINGS, bindingsId)).thenReturn(new Bindings(assets, List.of()));
        return new CatalogHero(identity, bindingsId);
    }

    private static MediaAssetReference credited(UUID id, MediaSemanticType type) {
        return new MediaAssetReference(id, type, MediaAssetState.ACTIVE,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 278, 436,
                        "https://img.example.test/" + id + ".png", List.of(new MediaCredit("OFFICIAL", "Garena",
                                false, "https://lienquan.garena.vn", "Garena", null, null, null, null))));
    }

    private static MediaAssetReference asset(UUID id, MediaSemanticType type, MediaAssetState state) {
        return new MediaAssetReference(id, type, state,
                new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 278, 436,
                        "https://img.example.test/" + id + ".png"));
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> items(HeroListView result) {
        return result.page().items();
    }

    private record CatalogHero(
            HeroIdentity identity,
            UUID bindingsId
    ) {
    }
}
