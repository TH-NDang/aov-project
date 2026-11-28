package com.wikiaov.hero.internal.web;

import static org.mockito.Mockito.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.MutableClock;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

/**
 * Heroes written and published through the admin API, for integration tests that need published heroes: an empty hero
 * catalog, one ruleset assigned to VN with a released patch, and images the mocked {@link MediaAssets} knows. The
 * request helpers act as an editor holding every hero and patch capability.
 */
public final class HeroAuthoringFixture {
    public static final String ROOT = "/api/wiki/v1";
    private static final UUID VN = UUID.fromString("5d5dcd5e-15b9-4d43-884d-111111111111");

    private final MockMvc mvc;
    private final JsonMapper json;
    private final JdbcClient jdbc;
    private final MediaAssets media;
    private final MutableClock clock;
    private final Map<MediaSemanticType, UUID> assets = new EnumMap<>(MediaSemanticType.class);
    private UUID ruleset;
    private UUID release;

    public HeroAuthoringFixture(MockMvc mvc, JsonMapper json, JdbcClient jdbc, MediaAssets media,
            MutableClock clock) {
        this.mvc = mvc;
        this.json = json;
        this.jdbc = jdbc;
        this.media = media;
        this.clock = clock;
    }

    /** Empties the hero and patch catalogs, then opens a released patch in VN. */
    @SuppressWarnings("unchecked")
    public void prepare() throws Exception {
        clock.set(Instant.parse("2026-10-15T00:00:00Z"));
        jdbc.sql("TRUNCATE hero.import_job").update();
        jdbc.sql("TRUNCATE hero.hero CASCADE").update();
        jdbc.sql("TRUNCATE patch.game_patch,patch.gameplay_ruleset,patch.ranked_season CASCADE").update();
        for (var type : List.of(MediaSemanticType.HERO_HEAD, MediaSemanticType.HERO_PORTRAIT,
                MediaSemanticType.HERO_SPLASH, MediaSemanticType.HERO_SKILL_ICON)) {
            UUID id = UUID.randomUUID();
            assets.put(type, id);
            when(media.find(id)).thenReturn(Optional.of(
                    new MediaAssetReference(id, type, MediaAssetState.ACTIVE, new MediaAssetReference.CurrentVersion(
                            UUID.randomUUID(), "image/webp", 100, 100, "/media/" + id + "/v1.webp"))));
        }
        when(media.findAll(any())).thenAnswer(call -> {
            Map<UUID, MediaAssetReference> found = new HashMap<>();
            for (UUID id : (Collection<UUID>) call.getArgument(0)) {
                media.find(id).ifPresent(asset -> found.put(id, asset));
            }
            return found;
        });

        ruleset = id(send(post(ROOT + "/admin/rulesets"),
                Map.of("code", "AOV-SLUGS", "description", "Verified test fixture"), 201));
        send(post(ROOT + "/admin/regions/" + VN + "/ruleset-assignments"),
                Map.of("rulesetId", ruleset, "validFrom", "2026-01-01T00:00:00Z"), 201);
        var season = send(post(ROOT + "/admin/seasons"), Map.of("code", "slug-season", "displayName", "S1 2026"),
                201);
        send(post(ROOT + "/admin/seasons/" + season.get("id") + "/schedules"),
                Map.of("regionId", VN, "startsAt", "2026-01-01T00:00:00Z", "endsAt", "2027-01-01T00:00:00Z"), 201);
        release = release("slug-patch", 1, Instant.parse("2026-01-02T00:00:00Z"));
    }

    /**
     * A later published patch released in VN at {@code effectiveAt}; before then its release is scheduled and readers
     * of the current catalog do not see what is published for it.
     *
     * @return the release, for {@link #draft(String, String, UUID)}
     */
    public UUID scheduledRelease(String code, Instant effectiveAt) throws Exception {
        return release(code, 2, effectiveAt);
    }

    /** Creates and publishes a hero with a Vietnamese profile name; returns its id. */
    public UUID published(String code, String vietnameseName) throws Exception {
        var draft = draft(code, vietnameseName);
        publish(draft);
        return heroId(draft);
    }

    /** A new hero's first draft with every section a publication needs. */
    public Map<String, Object> draft(String code, String vietnameseName) throws Exception {
        return draft(code, vietnameseName, release);
    }

    /** {@link #draft(String, String)} observed at the patch of another release. */
    public Map<String, Object> draft(String code, String vietnameseName, UUID release) throws Exception {
        var draft = create(code, vietnameseName, release);
        UUID hero = heroId(draft), id = id(draft);
        String p = path(hero, id);
        draft = send(put(p + "/profile"), Map.of("expectedDraftVersion", number(draft, "version"), "translations",
                List.of(Map.of("locale", "vi-VN", "name", vietnameseName)), "roles", List.of("MAGE"), "positions",
                List.of("MID")), 200);
        draft = send(put(p + "/overview-ratings"), Map.of("expectedDraftVersion", number(draft, "version"),
                "scaleCode", "GAME_OVERVIEW_10", "survivability", 5, "attackDamage", 8, "skillEffects", 6,
                "difficulty", 4), 200);
        draft = send(put(p + "/combat-stats"), Map.of("expectedDraftVersion", number(draft, "version"), "values",
                List.of(Map.of("statKey", "HP", "baseValue", 3200, "unit", "POINT")), "sources",
                List.of(Map.of("label", "Verified fixture", "sourceUrl", "https://example.org/fixture",
                        "verificationState", "VERIFIED"))),
                200);
        draft = send(put(p + "/skills"), Map.of("expectedDraftVersion", number(draft, "version"), "skills",
                List.of(Map.of("skillKey", "skill-1-1", "kind", "ACTIVE", "displayOrder", 1, "iconAssetId",
                        assets.get(MediaSemanticType.HERO_SKILL_ICON), "translations",
                        List.of(Map.of("locale", "vi-VN", "name", "Skill", "description", "Text")),
                        "effects", List.of()))),
                200);
        draft = send(put(p + "/skins"), Map.of("expectedDraftVersion", number(draft, "version"), "skins", List.of()),
                200);
        return media(hero, id, draft);
    }

    /** The draft of a hero that will hold forms (ADR-024): names and images only. */
    public Map<String, Object> holderDraft(String code, String vietnameseName) throws Exception {
        var draft = create(code, vietnameseName, release);
        UUID hero = heroId(draft), id = id(draft);
        draft = send(put(path(hero, id) + "/profile"), Map.of("expectedDraftVersion", number(draft, "version"),
                "translations", List.of(Map.of("locale", "vi-VN", "name", vietnameseName)), "roles", List.of()),
                200);
        return media(hero, id, draft);
    }

    /** Makes the forms the forms of the holder, in order; each form's key is its code after the holder's code. */
    public void holdForms(UUID holder, UUID... forms) throws Exception {
        String holderCode = code(holder);
        var entries = new ArrayList<Map<String, Object>>();
        for (UUID form : forms) {
            entries.add(Map.of("heroId", form, "formKey", code(form).substring(holderCode.length() + 1)));
        }
        send(put(ROOT + "/admin/heroes/" + holder + "/forms"), Map.of("expectedForms", List.of(), "forms", entries),
                200);
    }

    public void publish(Map<String, Object> draft) throws Exception {
        send(post(path(heroId(draft), id(draft)) + "/publish"), Map.of("expectedVersion", number(draft, "version")),
                200);
    }

    /** Sends a request as an editor with every hero and patch capability and expects the status. */
    @SuppressWarnings("unchecked")
    public Map<String, Object> send(MockHttpServletRequestBuilder request, Object body, int status)
            throws Exception {
        request.with(jwt().jwt(t -> t.issuer("https://test.example/issuer").subject("editor")).authorities(
                new SimpleGrantedAuthority("catalog:read"), new SimpleGrantedAuthority("hero:write"),
                new SimpleGrantedAuthority("hero:publish"), new SimpleGrantedAuthority("patch:write"),
                new SimpleGrantedAuthority("patch:publish"), new SimpleGrantedAuthority("region:admin")));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        var response = mvc.perform(request).andExpect(status().is(status)).andReturn().getResponse();
        return response.getContentAsString().isEmpty()
                ? Map.of()
                : json.readValue(response.getContentAsString(), Map.class);
    }

    public static UUID heroId(Map<String, Object> draft) {
        return UUID.fromString((String) draft.get("heroId"));
    }

    /** The body that creates a hero at the fixture's release, for a test that expects the creation to fail. */
    public Map<String, Object> creation(String code, String vietnameseName) {
        return creation(code, vietnameseName, release);
    }

    private Map<String, Object> creation(String code, String vietnameseName, UUID release) {
        return Map.of("code", code, "initialLocale", "vi-VN", "name", vietnameseName, "rulesetId", ruleset,
                "releaseId", release);
    }

    private Map<String, Object> create(String code, String vietnameseName, UUID release) throws Exception {
        return send(post(ROOT + "/admin/heroes"), creation(code, vietnameseName, release), 201);
    }

    /** A published patch of the ruleset with this ordinal, released in VN at {@code effectiveAt}. */
    private UUID release(String code, int ordinal, Instant effectiveAt) throws Exception {
        UUID patch = id(send(post(ROOT + "/admin/patches"), Map.of("code", code, "translations",
                List.of(Map.of("locale", "vi-VN", "title", "Test patch " + code, "summary", "Test data"))), 201));
        UUID variant = id(send(post(ROOT + "/admin/patches/" + patch + "/variants"),
                Map.of("rulesetId", ruleset, "variantCode", "TEST", "rulesetOrdinal", ordinal), 201));
        send(post(ROOT + "/admin/patch-variants/" + variant + "/publish"), null, 204);
        send(post(ROOT + "/admin/patch-variants/" + variant + "/releases"),
                Map.of("regionId", VN, "effectiveAt", effectiveAt.toString()), 201);
        return jdbc.sql("SELECT id FROM patch.patch_release WHERE patch_variant_id=?").param(variant)
                .query(UUID.class).single();
    }

    private Map<String, Object> media(UUID hero, UUID id, Map<String, Object> draft) throws Exception {
        return send(put(path(hero, id) + "/media-bindings"), Map.of("expectedDraftVersion", number(draft, "version"),
                "bindings", Map.of("HEAD", assets.get(MediaSemanticType.HERO_HEAD), "PORTRAIT",
                        assets.get(MediaSemanticType.HERO_PORTRAIT), "SPLASH",
                        assets.get(MediaSemanticType.HERO_SPLASH))),
                200);
    }

    private String code(UUID hero) {
        return jdbc.sql("SELECT code FROM hero.hero WHERE id=?").param(hero).query(String.class).single();
    }

    private static UUID id(Map<String, Object> row) {
        return UUID.fromString((String) row.get("id"));
    }

    private static long number(Map<String, Object> row, String key) {
        return ((Number) row.get(key)).longValue();
    }

    private static String path(UUID hero, UUID draft) {
        return ROOT + "/admin/heroes/" + hero + "/drafts/" + draft;
    }
}
