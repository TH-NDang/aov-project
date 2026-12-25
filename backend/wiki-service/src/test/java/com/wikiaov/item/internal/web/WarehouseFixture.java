package com.wikiaov.item.internal.web;

import static org.mockito.Mockito.any;
import static org.mockito.Mockito.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssetState;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.patch.GameplayContext;
import com.wikiaov.patch.GameplayContexts;
import com.wikiaov.patch.PatchVariantReference;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.json.JsonMapper;

/**
 * The armory catalogs (items, arcana, spells, enchantments) written through the admin API, for integration tests that
 * mock {@link GameplayContexts} and {@link MediaAssets}: empty catalogs, one ruleset with one published patch variant,
 * and icons the mocked media knows. The request helpers act as an editor holding every armory capability.
 */
public final class WarehouseFixture {
    public static final String ROOT = "/api/wiki/v1/admin";
    public static final UUID RULESET = UUID.randomUUID();
    public static final UUID PATCH = UUID.randomUUID();
    public static final UUID VARIANT = UUID.randomUUID();
    /** A later patch of the ruleset, stored by {@link #laterVariant}. */
    public static final UUID LATER_PATCH = UUID.randomUUID();
    public static final UUID LATER_VARIANT = UUID.randomUUID();
    /** Far from the first patch, so a test can store its own patches after that one. */
    public static final int LATER_ORDINAL = 50;

    private static final List<String> GRANTS = List.of("catalog:read", "item:write", "item:publish", "arcana:write",
            "arcana:publish", "spell:write", "spell:publish", "enchantment:write", "enchantment:publish",
            "patch:write");

    private final MockMvc mvc;
    private final JsonMapper json;
    private final JdbcClient jdbc;
    private final MediaAssets media;
    private final GameplayContexts contexts;
    private final Map<UUID, MediaSemanticType> iconTypes = new HashMap<>();

    public WarehouseFixture(MockMvc mvc, JsonMapper json, JdbcClient jdbc, MediaAssets media,
            GameplayContexts contexts) {
        this.mvc = mvc;
        this.json = json;
        this.jdbc = jdbc;
        this.media = media;
        this.contexts = contexts;
    }

    /**
     * Empties the four catalogs, item categories and enchantment branches, stores the ruleset and its patch variant,
     * and answers the patch and media lookups. No region is open until {@link #currentContext} opens VN.
     */
    public void prepare() {
        for (String module : List.of("item", "arcana", "spell", "enchantment")) {
            jdbc.sql("TRUNCATE " + module + "." + module + " CASCADE").update();
        }
        jdbc.sql("TRUNCATE item.item_category CASCADE").update();
        jdbc.sql("TRUNCATE enchantment.enchantment_branch CASCADE").update();
        jdbc.sql("INSERT INTO patch.gameplay_ruleset(id,code,description,created_at) VALUES(?,?,?,now()) "
                + "ON CONFLICT DO NOTHING").params(RULESET, "warehouse-tests", "Tests").update();
        jdbc.sql("INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) "
                + "VALUES(?,?,now(),'test','editor') ON CONFLICT DO NOTHING").params(PATCH, "warehouse-tests")
                .update();
        jdbc.sql("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,"
                + "published_at,created_at) VALUES(?,?,?,'standard',1,'PUBLISHED',now(),now()) ON CONFLICT DO NOTHING")
                .params(VARIANT, PATCH, RULESET).update();
        when(contexts.variant(VARIANT)).thenReturn(new PatchVariantReference(VARIANT, PATCH, RULESET, null, 1, true));
        when(contexts.active(any())).thenReturn(List.of());
        when(media.find(any(UUID.class))).thenAnswer(call -> {
            UUID id = call.getArgument(0);
            var type = iconTypes.get(id);
            return type == null
                    ? Optional.empty()
                    : Optional.of(new MediaAssetReference(id, type, MediaAssetState.ACTIVE,
                            new MediaAssetReference.CurrentVersion(UUID.randomUUID(), "image/png", 64, 64,
                                    "/media/" + id + ".png")));
        });
    }

    /** Opens VN at the fixture's patch variant for reads of the current catalog. */
    public GameplayContext currentContext() {
        var context = new GameplayContext(UUID.randomUUID(), "VN", RULESET, "warehouse-tests", PATCH,
                "warehouse-tests", VARIANT, 1, Instant.now());
        when(contexts.resolve(eq("VN"), any())).thenReturn(context);
        return context;
    }

    /**
     * Opens VN at {@code variant} for the reads that ask which patches the open regions have reached, such as the
     * public slug index.
     */
    public void openAt(UUID variant, long ordinal) {
        when(contexts.active(any())).thenReturn(List.of(new GameplayContext(UUID.randomUUID(), "VN", RULESET,
                "warehouse-tests", PATCH, "warehouse-tests", variant, ordinal, Instant.now())));
    }

    /**
     * Stores a later published patch variant of the ruleset, at {@link #LATER_ORDINAL}, and answers its lookup. Until
     * {@link #openAt} opens it, its release is still scheduled.
     */
    public UUID laterVariant() {
        jdbc.sql("INSERT INTO patch.game_patch(id,code,created_at,created_by_issuer,created_by_subject) "
                + "VALUES(?,?,now(),'test','editor') ON CONFLICT DO NOTHING").params(LATER_PATCH,
                        "warehouse-tests-later")
                .update();
        jdbc.sql("INSERT INTO patch.patch_variant(id,patch_id,ruleset_id,variant_code,ruleset_ordinal,status,"
                + "published_at,created_at) VALUES(?,?,?,'standard',?,'PUBLISHED',now(),now()) ON CONFLICT DO NOTHING")
                .params(LATER_VARIANT, LATER_PATCH, RULESET, LATER_ORDINAL).update();
        when(contexts.variant(LATER_VARIANT))
                .thenReturn(new PatchVariantReference(LATER_VARIANT, LATER_PATCH, RULESET, null, LATER_ORDINAL, true));
        return LATER_VARIANT;
    }

    /** The item category {@code attack}, which the item contents of the tests name. */
    public void category() throws Exception {
        send(put(ROOT + "/item-categories/attack"), Map.of("expectedVersion", 0, "displayOrder", 0,
                "translations", List.of(Map.of("locale", "vi-VN", "name", "Công"))), 200);
    }

    /** A new entry's first draft at the fixture's patch variant; without content it is the empty draft. */
    public Map<String, Object> create(String path, String code, @Nullable Map<String, Object> content)
            throws Exception {
        return create(path, code, VARIANT, content);
    }

    /** {@link #create(String, String, Map)} observed at another patch variant of the ruleset. */
    public Map<String, Object> create(String path, String code, UUID variant, @Nullable Map<String, Object> content)
            throws Exception {
        var body = new HashMap<String, Object>();
        body.put("code", code);
        body.put("rulesetId", RULESET);
        body.put("effectiveFromPatchVariantId", variant);
        body.put("initialLocale", "vi-VN");
        body.put("name", "Mục thử nghiệm");
        if (content != null) {
            body.put("content", content);
        }
        return send(post(ROOT + "/" + path), body, 201);
    }

    @SuppressWarnings("unchecked")
    public void publish(String path, Map<String, Object> draft) throws Exception {
        var revision = (Map<String, Object>) draft.get("revision");
        send(post(draftPath(path, draft) + "/publish"), Map.of("expectedVersion", revision.get("version")), 200);
    }

    /** An icon of {@code type} that the mocked media answers for. */
    public UUID icon(MediaSemanticType type) {
        UUID id = UUID.randomUUID();
        iconTypes.put(id, type);
        return id;
    }

    /** Sends a request as an editor with every armory capability and expects the status. */
    @SuppressWarnings("unchecked")
    public Map<String, Object> send(MockHttpServletRequestBuilder request, @Nullable Object body, int expected)
            throws Exception {
        request.with(jwt().jwt(token -> token.issuer("https://test.example/issuer").subject("editor"))
                .authorities(GRANTS.stream().map(SimpleGrantedAuthority::new).toArray(SimpleGrantedAuthority[]::new)));
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        String response = mvc.perform(request).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return response.isEmpty() ? Map.of() : json.readValue(response, Map.class);
    }

    @SuppressWarnings("unchecked")
    public static String draftPath(String path, Map<String, Object> entry) {
        return ROOT + "/" + path + "/" + entry.get("id") + "/drafts/"
                + ((Map<String, Object>) entry.get("revision")).get("id");
    }
}
