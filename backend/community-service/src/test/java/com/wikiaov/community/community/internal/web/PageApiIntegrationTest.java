package com.wikiaov.community.community.internal.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.community.community.internal.domain.MemberProfileKey;
import com.wikiaov.community.testsupport.ApiCalls;
import com.wikiaov.community.testsupport.CommunityApplicationTest;
import com.wikiaov.community.testsupport.CompetitionFixture;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

@CommunityApplicationTest
class PageApiIntegrationTest {
    @Autowired
    MockMvc mvc;
    @Autowired
    JsonMapper json;
    @Autowired
    JdbcTemplate jdbc;
    @MockitoBean
    JwtDecoder decoder;
    static final String ROOT = "/api/community/v1";

    @Test
    void adminDirectoryFiltersByIdentityAndCountryAndRanksByActivity() throws Exception {
        String marker = "listing" + UUID.randomUUID().toString().substring(0, 8);
        var busy = new HashMap<String, Object>();
        busy.put("name", marker + " Busy");
        busy.put("country", "XK");
        busy.put("personRoles", List.of("COACH"));
        busy.put("history", List.of(Map.of("title", "First stint"), Map.of("title", "Second stint")));
        var quiet = new HashMap<String, Object>();
        quiet.put("name", marker + " Quiet");
        quiet.put("country", "XY");
        quiet.put("personRoles", List.of("COACH"));
        send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", marker + "-quiet", "content", quiet));
        send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", marker + "-busy", "content", busy));

        var ranked = send(get(ROOT + "/admin/pages").param("q", marker).param("sort", "ACTIVITY"), "editor", true,
                null);
        assertThat(ranked.path("items").get(0).path("code").asText()).isEqualTo(marker + "-busy");
        var named = send(get(ROOT + "/admin/pages").param("q", marker).param("sort", "NAME"), "editor", true, null);
        assertThat(named.path("items").get(0).path("code").asText()).isEqualTo(marker + "-busy");
        var country = send(get(ROOT + "/admin/pages").param("q", marker).param("country", "XY"), "editor", true, null);
        assertThat(country.path("totalElements").asInt()).isEqualTo(1);

        var team = send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "TEAM", "code", marker + "-team",
                "content", Map.of("name", marker + " Team")));
        String identity = team.path("entityId").asText();
        var byIdentity = send(get(ROOT + "/admin/pages").param("entityIds", identity), "editor", true, null);
        assertThat(byIdentity.path("totalElements").asInt()).isEqualTo(1);
        assertThat(byIdentity.path("items").get(0).path("id").asText()).isEqualTo(team.path("id").asText());

        mvc.perform(as(get(ROOT + "/admin/pages").param("sort", "NOPE"), "editor", true))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void adminDirectoryKeepsThePagesWithoutSocialLinks() throws Exception {
        String marker = "nolinks" + UUID.randomUUID().toString().substring(0, 8);
        send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "PERSON", "code", marker + "-quiet",
                "content", Map.of("name", marker + " Quiet", "personRoles", List.of("COACH"))));
        send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", marker + "-linked", "content",
                        Map.of("name", marker + " Linked", "personRoles", List.of("COACH"), "links",
                                List.of(Map.of("label", "YouTube", "url", "https://www.youtube.com/@linked")))));

        for (var sort : List.of("ACTIVE", "NAME")) {
            var found = send(get(ROOT + "/admin/pages").param("q", marker).param("missing", "LINKS")
                    .param("sort", sort), "editor", true, null);
            assertThat(found.path("totalElements").asInt()).isEqualTo(1);
            assertThat(found.path("items").get(0).path("code").asText()).isEqualTo(marker + "-quiet");
        }
        mvc.perform(as(get(ROOT + "/admin/pages").param("missing", "NOPE"), "editor", true))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void teamAffiliationsFollowRosterEditsWithoutLeakingDraftsOrChangingPersonalHistory() throws Exception {
        var person = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PLAYER", "code", "member-" + UUID.randomUUID(), "content",
                        Map.of("name", "Canonical player", "sources",
                                List.of(Map.of("label", "Source", "url", "https://example.com")),
                                "history", List.of(Map.of("title", "Existing career milestone")))));
        String personId = person.path("id").asText();
        var content = new HashMap<String, Object>();
        content.put("name", "Linked team");
        content.put("sources", List.of(Map.of("label", "Source", "url", "https://example.com")));
        content.put("roster",
                List.of(Map.of("pageId", personId, "name", "Stale name", "role", "Jungle", "status", "Active")));
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "linked-team-" + UUID.randomUUID(), "content", content));
        String teamId = team.path("id").asText();
        assertThat(team.path("content").path("roster").get(0).path("name").asText()).isEqualTo("Canonical player");
        mvc.perform(as(get(ROOT + "/admin/pages/" + personId + "/teams"), "editor", true))
                .andExpect(jsonPath("$[0].teamPageId").value(teamId))
                .andExpect(jsonPath("$[0].member.role").value("Jungle"));
        mvc.perform(get(ROOT + "/pages/" + personId + "/teams")).andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/admin/pages/" + personId + "/teams")).andExpect(status().isUnauthorized());
        send(post(ROOT + "/admin/pages/" + personId + "/publish"), "editor", true, Map.of("version", 0));
        mvc.perform(get(ROOT + "/pages/" + personId + "/teams")).andExpect(jsonPath("$.length()").value(0));
        var published = send(post(ROOT + "/admin/pages/" + teamId + "/publish"), "editor", true, Map.of("version", 0));

        content.put("roster",
                List.of(Map.of("pageId", personId, "name", "Stale name", "role", "Support", "status", "Substitute")));
        var saved = send(put(ROOT + "/admin/pages/" + teamId), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        mvc.perform(as(get(ROOT + "/admin/pages/" + personId + "/teams"), "editor", true))
                .andExpect(jsonPath("$[0].member.role").value("Support"));
        mvc.perform(get(ROOT + "/pages/" + personId + "/teams"))
                .andExpect(jsonPath("$[0].member.role").value("Jungle"));
        mvc.perform(as(get(ROOT + "/admin/pages/" + personId), "editor", true))
                .andExpect(jsonPath("$.content.history[0].title").value("Existing career milestone"))
                .andExpect(jsonPath("$.version").value(1));
        send(post(ROOT + "/admin/pages/" + teamId + "/publish"), "editor", true,
                Map.of("version", saved.path("version").asLong()));
        mvc.perform(get(ROOT + "/pages/" + personId + "/teams"))
                .andExpect(jsonPath("$[0].member.role").value("Support"));
    }

    @Test
    void aPublishedPageNamesTheTeamsOfItsHistoryAlsoWhileTheirPagesAreDrafts() throws Exception {
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "draft-team-" + UUID.randomUUID(), "content",
                        Map.of("name", "Draft team")));
        String teamPage = team.path("id").asText();
        var player = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PLAYER", "code", "career-" + UUID.randomUUID(), "content",
                        Map.of("name", "Career player", "sources",
                                List.of(Map.of("label", "Source", "url", "https://example.com")), "history",
                                List.of(Map.of("title", "Spring Finals", "role", "Draft team", "relatedPageId",
                                        teamPage), Map.of("title", "Retired")))));
        String id = player.path("id").asText();
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true, Map.of("version", 0));

        mvc.perform(get(ROOT + "/pages/" + teamPage)).andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/pages/" + id))
                .andExpect(jsonPath("$.historyTeams.length()").value(1))
                .andExpect(jsonPath("$.historyTeams['" + teamPage + "']").value(team.path("entityId").asText()));
    }

    @Test
    void rosterEntriesKeepTheirLaneAndStandingBesideTheirWording() throws Exception {
        var content = new HashMap<String, Object>();
        content.put("name", "Coded team");
        content.put("roster", List.of(
                Map.of("name", "Jungler", "role", "Đi rừng · Đội trưởng", "status", "Chính thức · AOG 2026",
                        "lane", "JUNGLE", "standing", "ACTIVE", "captain", true),
                Map.of("name", "Coach", "role", "Huấn luyện viên", "standing", "STAFF"),
                Map.of("name", "Trialist", "role", "Đường giữa", "status", "Thử việc")));

        var roster = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "coded-" + UUID.randomUUID(), "content", content)).path("content")
                .path("roster");

        assertThat(roster.get(0).path("lane").asText()).isEqualTo("JUNGLE");
        assertThat(roster.get(0).path("standing").asText()).isEqualTo("ACTIVE");
        assertThat(roster.get(0).path("role").asText()).isEqualTo("Đi rừng · Đội trưởng");
        assertThat(roster.get(0).path("captain").asBoolean()).isTrue();
        assertThat(roster.get(1).path("standing").asText()).isEqualTo("STAFF");
        assertThat(roster.get(1).path("captain").asBoolean()).isFalse();
        assertThat(roster.get(2).path("lane").isNull()).isTrue();
        assertThat(roster.get(2).path("standing").isNull()).isTrue();
    }

    @Test
    void aStaffMemberWhoPlaysALaneIsRejected() throws Exception {
        var content = Map.of("name", "Confused team", "roster", List.of(
                Map.of("name", "Coach", "role", "Huấn luyện viên", "lane", "MID", "standing", "STAFF")));

        mvc.perform(as(post(ROOT + "/admin/pages"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(
                        Map.of("kind", "TEAM", "code", "confused-" + UUID.randomUUID(), "content", content))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PAGE_INVALID_CONTENT"));
    }

    @Test
    void linkedDraftPeopleCannotBeDeletedAndRostersRejectNonPersonProfiles() throws Exception {
        var person = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", "coach-" + UUID.randomUUID(), "content",
                        Map.of("name", "Coach", "personRoles", List.of("COACH"))));
        String personId = person.path("id").asText();
        var content = new HashMap<String, Object>();
        content.put("name", "Roster team");
        content.put("roster", List.of(Map.of("pageId", personId, "name", "Coach", "role", "Coach")));
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "roster-team-" + UUID.randomUUID(), "content", content));
        String teamId = team.path("id").asText();
        mvc.perform(as(post(ROOT + "/admin/pages/" + personId + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}"))
                .andExpect(status().isConflict());
        content.put("roster", List.of(Map.of("pageId", teamId, "name", "Wrong kind", "role", "Coach")));
        mvc.perform(as(put(ROOT + "/admin/pages/" + teamId), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                .andExpect(status().isUnprocessableEntity());
        content.put("roster", List.of());
        send(put(ROOT + "/admin/pages/" + teamId), "editor", true, Map.of("version", 0, "content", content));
        mvc.perform(as(get(ROOT + "/admin/pages/" + personId + "/teams"), "editor", true))
                .andExpect(jsonPath("$.length()").value(0));
        send(post(ROOT + "/admin/pages/" + personId + "/delete"), "editor", true, Map.of("version", 0));
    }

    @Test
    void personnelRolesShareOneProfileAndPublicFiltersUseOnlyPublishedRoles() throws Exception {
        String code = "person-" + UUID.randomUUID();
        var content = new HashMap<String, Object>();
        content.put("name", "Example Coach and Caster");
        content.put("personRoles", List.of("COACH", "CASTER"));
        content.put("sources", List.of(Map.of("label", "Event", "url", "https://example.com/event")));
        var created = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", code, "content", content));
        String id = created.path("id").asText();
        assertThat(created.path("entityId").isNull()).isTrue();
        for (String group : List.of("COACHING", "BROADCAST")) {
            mvc.perform(as(get(ROOT + "/admin/pages").param("personRole", group).param("q", code), "editor", true))
                    .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.items[0].id").value(id));
            mvc.perform(get(ROOT + "/pages").param("personRole", group).param("q", code))
                    .andExpect(jsonPath("$.totalElements").value(0));
        }
        var published = send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true, Map.of("version", 0));
        content.put("personRoles", List.of("HOST"));
        send(put(ROOT + "/admin/pages/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        mvc.perform(get(ROOT + "/pages").param("personRole", "COACHING").param("q", code))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(get(ROOT + "/pages").param("personRole", "HOST").param("q", code))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(get(ROOT + "/admin/pages").param("personRole", "HOST").param("q", code), "editor", true))
                .andExpect(jsonPath("$.items[0].id").value(id));
        mvc.perform(as(get(ROOT + "/admin/pages").param("personRole", "COACHING").param("q", code), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(ROOT + "/pages").param("personRole", "OWNER"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void playersCanAlsoHaveBroadcastRolesWithoutAnotherProfile() throws Exception {
        String code = "player-talent-" + UUID.randomUUID();
        var created = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PLAYER", "code", code, "content",
                        Map.of("name", "Guest player", "personRoles", List.of("GUEST_ANALYST"))));
        assertThat(created.path("entityId").asText()).isNotBlank();
        for (String filter : List.of("kind=PLAYER", "personRole=BROADCAST")) {
            mvc.perform(as(get(ROOT + "/admin/pages?" + filter).param("q", code), "editor", true))
                    .andExpect(jsonPath("$.totalElements").value(1))
                    .andExpect(jsonPath("$.items[0].id").value(created.path("id").asText()));
        }
    }

    @Test
    void personnelValidationRejectsMissingUnknownDuplicateAndOrganizationRoles() throws Exception {
        for (var roles : List.of(List.of(), List.of("UNKNOWN"), List.of("COACH", "COACH"))) {
            mvc.perform(as(post(ROOT + "/admin/pages"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("kind", "PERSON", "code", "invalid-" + UUID.randomUUID(),
                            "content", Map.of("name", "Invalid roles", "personRoles", roles)))))
                    .andExpect(status().isUnprocessableEntity());
        }
        mvc.perform(as(post(ROOT + "/admin/pages"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("kind", "ORGANIZATION", "code", "invalid-" + UUID.randomUUID(),
                        "content", Map.of("name", "Organization", "personRoles", List.of("COACH"))))))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(as(post(ROOT + "/admin/pages"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("kind", "PERSON", "code", "invalid-" + UUID.randomUUID(),
                        "entityId", UUID.randomUUID(), "content",
                        Map.of("name", "Coach", "personRoles", List.of("COACH"))))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void claimsDoNotExposeDraftsOrGrantUnrelatedAccountsPageAuthority() throws Exception {
        var content = new HashMap<String, Object>();
        content.put("name", "Example Team");
        content.put("sources", List.of(Map.of("label", "Official", "url", "https://example.com/team")));
        var created = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "team-" + UUID.randomUUID(), "content", content));
        String id = created.path("id").asText();
        assertThat(created.path("entityId").asText()).isNotBlank();
        mvc.perform(get(ROOT + "/pages/" + id)).andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/me/claims")).andExpect(status().isUnauthorized());
        var published = send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true,
                Map.of("version", created.path("version").asLong()));
        var claim = send(post(ROOT + "/me/pages/" + id + "/claims"), "representative", false,
                Map.of("evidence", "Private verification evidence"));
        mvc.perform(as(get(ROOT + "/admin/page-claims"), "representative", false)).andExpect(status().isForbidden());
        var decision = Map.of("version", 0, "approve", true, "resolution", "Verified through official channel");
        mvc.perform(
                as(post(ROOT + "/admin/page-claims/" + claim.path("id").asText() + "/decision"), "representative", true)
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(decision)))
                .andExpect(status().isUnprocessableEntity());
        send(post(ROOT + "/admin/page-claims/" + claim.path("id").asText() + "/decision"), "reviewer", true, decision);
        mvc.perform(get(ROOT + "/pages/" + id)).andExpect(jsonPath("$.represented").value(true))
                .andExpect(jsonPath("$.evidence").doesNotExist());
        content.put("name", "Unpublished change");
        var draft = send(put(ROOT + "/admin/pages/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        var presented = send(put(ROOT + "/me/pages/" + id + "/presentation"), "representative", false,
                Map.of("version", draft.path("version").asLong(), "content",
                        Map.of("biography", "Official introduction", "links", List.of())));
        assertThat(presented.path("content").path("name").asText()).isEqualTo("Example Team");
        mvc.perform(
                as(post(ROOT + "/me/pages/" + id + "/posts"), "outsider", false).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"Impersonation\",\"asPage\":true,\"publish\":true}"))
                .andExpect(status().isForbidden());
        send(post(ROOT + "/me/pages/" + id + "/follow"), "fan", false, Map.of("following", true));
        var posted = send(post(ROOT + "/me/pages/" + id + "/posts"), "representative", false,
                Map.of("body", "Official news", "asPage", true, "publish", true));
        mvc.perform(as(get(ROOT + "/me/notifications"), "fan", false)).andExpect(jsonPath("$.totalElements").value(1));
        send(post(ROOT + "/me/posts/" + posted.path("id").asText() + "/comments"), "fan", false,
                Map.of("body", "Hello", "asPage", false));
        var invitation = send(post(ROOT + "/me/pages/" + id + "/invitations"), "representative", false,
                Map.of("role", "EDITOR"));
        send(post(ROOT + "/me/invitations/accept"), "delegate", false,
                Map.of("token", invitation.path("token").asText()));
        mvc.perform(as(post(ROOT + "/me/invitations/accept"), "other", false).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("token", invitation.path("token").asText()))))
                .andExpect(status().isUnprocessableEntity());
        var memberList = send(get(ROOT + "/me/pages/" + id + "/members"), "representative", false, null);
        String ownerId = "";
        for (var member : memberList) {
            if (member.path("role").asText().equals("OWNER")) {
                ownerId = member.path("id").asText();
            }
        }
        send(post(ROOT + "/me/pages/" + id + "/members/" + ownerId + "/revoke"), "reviewer", true, null);
        mvc.perform(get(ROOT + "/pages/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.represented").value(false));
        mvc.perform(
                as(post(ROOT + "/me/pages/" + id + "/posts"), "delegate", false).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"body\":\"No longer authorized\",\"asPage\":true,\"publish\":true}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void membersPostOnTheirOwnWithPrivateDraftsAndCannotRepublishWhatAReportHid() throws Exception {
        String pageId = publishedOrganization("Not a wall");
        String author = "own-author-" + UUID.randomUUID();
        mvc.perform(as(post(ROOT + "/me/pages/" + pageId + "/posts"), author, false)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"body\":\"On their wall\",\"asPage\":false,\"publish\":true}"))
                .andExpect(status().isUnprocessableEntity());

        var draft = send(post(ROOT + "/me/posts"), author, false, Map.of("body", "Private draft", "publish", false));
        String postId = draft.path("id").asText();
        String memberId = draft.path("authorId").asText();
        assertThat(draft.path("pageId").isNull()).isTrue();
        mvc.perform(get(ROOT + "/members/" + memberId + "/posts")).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(get(ROOT + "/me/members/" + memberId + "/posts"), "other", false))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(get(ROOT + "/me/members/" + memberId + "/posts"), author, false))
                .andExpect(jsonPath("$.items[0].post.own").value(true))
                .andExpect(jsonPath("$.items[0].page").isEmpty());
        mvc.perform(as(put(ROOT + "/me/posts/" + postId), "other", false).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", draft.path("version").asLong(), "body", "Mine now",
                        "publish", true))))
                .andExpect(status().isForbidden());
        var published = send(put(ROOT + "/me/posts/" + postId), author, false,
                Map.of("version", draft.path("version").asLong(), "body", "Published text", "publish", true));
        mvc.perform(get(ROOT + "/members/" + memberId + "/posts")).andExpect(jsonPath("$.totalElements").value(1));

        hideByReport(postId, null);

        mvc.perform(get(ROOT + "/members/" + memberId + "/posts")).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(put(ROOT + "/me/posts/" + postId), author, false).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", published.path("version").asLong() + 1, "body",
                        "Bypass", "publish", true))))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void publishedPageImagesRemainProtectedAfterChangingTheDraft() throws Exception {
        String asset = UUID.randomUUID().toString();
        var content = new HashMap<String, Object>();
        content.put("name", "Image owner");
        content.put("avatarUrl", "https://cdn.example/assets/" + asset + "/" + UUID.randomUUID() + ".png");
        content.put("sources", List.of(Map.of("label", "Official", "url", "https://example.com")));
        var page = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "image-" + UUID.randomUUID(), "content", content));
        String id = page.path("id").asText();
        var published = send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true, Map.of("version", 0));
        content.put("avatarUrl", "");
        send(put(ROOT + "/admin/pages/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        mvc.perform(as(get(ROOT + "/admin/media-assets/" + asset + "/usage"), "editor", true))
                .andExpect(jsonPath("$.references").value(1));
        mvc.perform(as(post(ROOT + "/admin/media-assets/" + asset + "/retire"), "editor", true))
                .andExpect(status().isConflict());
    }

    @Test
    void pagesOfOnePersonKeepNoPictures() throws Exception {
        for (var kind : List.of("PLAYER", "PERSON")) {
            assertThat(publishedPictures(kind)).as(kind).isEmpty();
        }
    }

    /** The avatar and cover a page of {@code kind} shows once an editor who set both has published it. */
    private List<String> publishedPictures(String kind) throws Exception {
        var content = Map.of("name", "Pictured " + UUID.randomUUID(), "avatarUrl",
                "https://img.example.test/player.png",
                "coverUrl", "https://img.example.test/cover.png", "personRoles", List.of("CASTER"), "sources",
                List.of(Map.of("label", "Official", "url", "https://example.com")));
        var page = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", kind, "code", "pictured-" + UUID.randomUUID(), "content", content));
        send(post(ROOT + "/admin/pages/" + page.path("id").asText() + "/publish"), "publisher", true,
                Map.of("version", 0));

        var shown = json.readTree(mvc.perform(get(ROOT + "/pages/" + page.path("id").asText()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).path("content");
        return Stream.of("avatarUrl", "coverUrl").map(field -> shown.path(field).asText(""))
                .filter(url -> !url.isEmpty()).toList();
    }

    @Test
    void personnelOfPublishedCompetitionsAreListedWithWhatTheyDid() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var coach = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", "staff-" + suffix, "content",
                        Map.of("name", "Coach " + suffix, "personRoles", List.of("COACH"))));
        var a = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "staff-a-" + suffix, "name", "Alpha")));
        var b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "staff-b-" + suffix, "name", "Beta")));
        var tournament = send(post(ROOT + "/admin/tournaments"), "editor", true, Map.of("content",
                Map.of("code", "staff-cup-" + suffix, "name", "Staff cup", "region", "VN", "staff",
                        List.of(Map.of("teamId", a.path("id").asText(), "pageId", coach.path("id").asText(), "role",
                                "COACH")))));
        String id = tournament.path("id").asText();
        var plan = Map.of("sourceUrl", "https://example.com/rules",
                "entrants", List.of(Map.of("teamId", a.path("id").asText()), Map.of("teamId", b.path("id").asText())),
                "stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5, "legs",
                        1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", plan));

        send(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));

        mvc.perform(get(ROOT + "/competitions/participants").param("kind", "PERSON").param("q", suffix))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(coach.path("id").asText()))
                .andExpect(jsonPath("$.items[0].roles[0]").value("COACH"))
                .andExpect(jsonPath("$.items[0].team.name").value("Alpha"));
        mvc.perform(get(ROOT + "/competitions").param("personPageId", coach.path("id").asText()))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.items[0].id").value(id));
    }

    @Test
    void pagesAreFilteredAndFoundByTheExactNameOfTheirKind() throws Exception {
        String marker = "kind" + UUID.randomUUID().toString().substring(0, 8);
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", marker + "-team", "content", Map.of("name", marker + " Team")));
        send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", marker + "-host", "content", Map.of("name", marker + " Host")));

        var teams = send(get(ROOT + "/admin/pages").param("q", marker).param("kind", "TEAM"), "editor", true, null);
        assertThat(teams.path("totalElements").asInt()).isEqualTo(1);
        assertThat(teams.path("items").get(0).path("kind").asText()).isEqualTo("TEAM");
        mvc.perform(as(get(ROOT + "/admin/pages").param("kind", "team"), "editor", true))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("PAGE_INVALID_CONTENT"));
        mvc.perform(get(ROOT + "/pages/by-entity/SQUAD/" + team.path("entityId").asText()))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("PAGE_NOT_FOUND"));
    }

    @Test
    void aDraftWithAFollowerIsKeptWhenItsDeletionIsAsked() throws Exception {
        var draft = send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "ORGANIZATION", "code",
                "followed-" + UUID.randomUUID(), "content", Map.of("name", "Followed draft")));
        jdbc.update("INSERT INTO community.follow (id, page_id, actor) VALUES (?, ?, ?)", UUID.randomUUID(),
                UUID.fromString(draft.path("id").asText()), "early-fan");

        mvc.perform(as(post(ROOT + "/admin/pages/" + draft.path("id").asText() + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"version\":" + draft.path("version").asLong() + "}"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PAGE_CONFLICT"))
                .andExpect(jsonPath("$.detail").value("The page has representatives, requests or community activity."));
    }

    @Test
    void theAuditTrailKeepsStoringItsActionsAsText() throws Exception {
        String code = "audited-" + UUID.randomUUID();
        var created = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", code, "content", Map.of("name", "Audited")));
        send(put(ROOT + "/admin/pages/" + created.path("id").asText()), "editor", true,
                Map.of("version", created.path("version").asLong(), "content", Map.of("name", "Audited again")));

        assertThat(jdbc.queryForList("SELECT action FROM community.page_audit WHERE page_id = ? ORDER BY occurred_at",
                String.class, UUID.fromString(created.path("id").asText())))
                .containsExactly("PAGE_CREATED", "PAGE_DRAFT_UPDATED");
    }

    @Test
    void aPageLargerThanTheListLimitIsAnInvalidQueryParameter() throws Exception {
        mvc.perform(get(ROOT + "/pages").param("size", "101")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"))
                .andExpect(jsonPath("$.errors[0].path").value("size"));
    }

    @Test
    void theFeedOfAManagedPageKeepsItsListLimit() throws Exception {
        mvc.perform(as(get(ROOT + "/me/pages/" + UUID.randomUUID() + "/feed").param("size", "101"), "fan", false))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"))
                .andExpect(jsonPath("$.errors[0].path").value("size"));
    }

    @Test
    void anUnknownQueryParameterOfAPublicPageReadIsAnInvalidQueryParameter() throws Exception {
        mvc.perform(get(ROOT + "/pages?unexpected=true")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));
        mvc.perform(get(ROOT + "/pages/by-code/anything?unexpected=true")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_QUERY_PARAMETER"));
    }

    @Test
    void onlyUntouchedDraftsCanBeDeletedAndOfficialLinksAreKept() throws Exception {
        String code = "draft-organizer-" + UUID.randomUUID();
        var content = new HashMap<String, Object>();
        content.put("name", "Draft organizer");
        content.put("links",
                List.of(Map.of("label", "YouTube", "url", "https://www.youtube.com/@example", "official", true)));
        content.put("sources", List.of(Map.of("label", "Official", "url", "https://example.com")));
        var draft = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", code, "content", content));
        String id = draft.path("id").asText();
        assertThat(draft.path("content").path("links").get(0).path("official").asBoolean()).isTrue();

        mvc.perform(as(post(ROOT + "/admin/pages/" + id + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":99}"))
                .andExpect(status().isConflict());
        mvc.perform(as(post(ROOT + "/admin/pages/" + id + "/delete"), "fan", false)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"version\":" + draft.path("version").asLong() + "}"))
                .andExpect(status().isForbidden());
        send(post(ROOT + "/admin/pages/" + id + "/delete"), "editor", true,
                Map.of("version", draft.path("version").asLong()));
        mvc.perform(as(get(ROOT + "/admin/pages/" + id), "editor", true)).andExpect(status().isNotFound());

        var reused = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", code, "content", content));
        String reusedId = reused.path("id").asText();
        var published = send(post(ROOT + "/admin/pages/" + reusedId + "/publish"), "publisher", true,
                Map.of("version", reused.path("version").asLong()));
        var withdrawn = send(post(ROOT + "/admin/pages/" + reusedId + "/withdraw"), "publisher", true,
                Map.of("version", published.path("version").asLong()));
        mvc.perform(as(post(ROOT + "/admin/pages/" + reusedId + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"version\":" + withdrawn.path("version").asLong() + "}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAGE_CONFLICT"));
    }

    @Test
    void ownerlessPagesAreHandedOverWithAOneTimeCode() throws Exception {
        var content = Map.of("name", "Official channel", "sources",
                List.of(Map.of("label", "Official", "url", "https://example.com")));
        var draft = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "channel-" + UUID.randomUUID(), "content", content));
        String id = draft.path("id").asText();
        String handover = ROOT + "/admin/pages/" + id + "/handover";

        mvc.perform(as(post(handover), "publisher", true)).andExpect(status().isConflict());
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "publisher", true,
                Map.of("version", draft.path("version").asLong()));
        mvc.perform(as(post(handover), "fan", false)).andExpect(status().isForbidden());
        mvc.perform(as(get(handover), "publisher", true)).andExpect(jsonPath("$.pending").value(false));

        var replaced = send(post(handover), "publisher", true, null);
        var issued = send(post(handover), "publisher", true, null);
        assertThat(issued.path("id").isMissingNode()).isTrue();
        mvc.perform(as(get(handover), "publisher", true)).andExpect(jsonPath("$.pending").value(true))
                .andExpect(jsonPath("$.expiresAt").isNotEmpty());
        accept(replaced.path("token").asText(), "channel-owner").andExpect(status().isUnprocessableEntity());
        accept(issued.path("token").asText(), "channel-owner").andExpect(status().isOk())
                .andExpect(jsonPath("$.pageId").value(id));

        mvc.perform(get(ROOT + "/pages/" + id)).andExpect(jsonPath("$.represented").value(true));
        mvc.perform(as(get(ROOT + "/me/pages/" + id + "/members"), "channel-owner", false))
                .andExpect(jsonPath("$[0].role").value("OWNER")).andExpect(jsonPath("$[0].self").value(true));
        mvc.perform(as(get(ROOT + "/me/notifications"), "channel-owner", false))
                .andExpect(jsonPath("$.totalElements").value(1));
        accept(issued.path("token").asText(), "someone-else").andExpect(status().isUnprocessableEntity());
        mvc.perform(as(post(handover), "publisher", true)).andExpect(status().isConflict());
        mvc.perform(as(get(handover), "publisher", true)).andExpect(jsonPath("$.pending").value(false));

        var other = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "channel-" + UUID.randomUUID(), "content", content));
        String otherHandover = ROOT + "/admin/pages/" + other.path("id").asText() + "/handover";
        send(post(ROOT + "/admin/pages/" + other.path("id").asText() + "/publish"), "publisher", true,
                Map.of("version", other.path("version").asLong()));
        var cancelled = send(post(otherHandover), "publisher", true, null);
        send(post(otherHandover + "/cancel"), "publisher", true, null);
        mvc.perform(as(get(otherHandover), "publisher", true)).andExpect(jsonPath("$.pending").value(false));
        accept(cancelled.path("token").asText(), "channel-owner").andExpect(status().isUnprocessableEntity());
    }

    @Test
    void publishedPostsCountOneLikePerAccount() throws Exception {
        String author = "like-author-" + UUID.randomUUID();
        var story = send(post(ROOT + "/me/posts"), author, false, Map.of("body", "Match day", "publish", true));
        var draft = send(post(ROOT + "/me/posts"), author, false, Map.of("body", "Not yet", "publish", false));
        String writings = "/members/" + story.path("authorId").asText() + "/posts";
        String like = ROOT + "/me/posts/" + story.path("id").asText() + "/like";
        assertThat(story.path("likes").asLong()).isZero();

        mvc.perform(post(like).contentType(MediaType.APPLICATION_JSON).content("{\"liked\":true}"))
                .andExpect(status().isUnauthorized());
        send(post(like), "fan", false, Map.of("liked", true));
        assertThat(send(post(like), "fan", false, Map.of("liked", true)).path("likes").asLong()).isEqualTo(1);
        assertThat(send(post(like), "other-fan", false, Map.of("liked", true)).path("likes").asLong()).isEqualTo(2);
        mvc.perform(get(ROOT + writings)).andExpect(jsonPath("$.items[0].post.likes").value(2))
                .andExpect(jsonPath("$.items[0].post.liked").value(false));
        mvc.perform(as(get(ROOT + "/me" + writings), "fan", false))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Match day')].post.liked").value(true));
        mvc.perform(as(get(ROOT + "/me" + writings), "stranger", false))
                .andExpect(jsonPath("$.items[0].post.liked").value(false));

        var unliked = send(post(like), "fan", false, Map.of("liked", false));
        assertThat(unliked.path("liked").asBoolean()).isFalse();
        assertThat(unliked.path("likes").asLong()).isEqualTo(1);
        assertThat(send(post(like), "fan", false, Map.of("liked", false)).path("likes").asLong()).isEqualTo(1);
        mvc.perform(as(post(ROOT + "/me/posts/" + draft.path("id").asText() + "/like"), "fan", false)
                .contentType(MediaType.APPLICATION_JSON).content("{\"liked\":true}")).andExpect(status().isNotFound());
        hideByReport(story.path("id").asText(), null);
        mvc.perform(as(post(like), "late-fan", false).contentType(MediaType.APPLICATION_JSON)
                .content("{\"liked\":true}")).andExpect(status().isNotFound());
    }

    @Test
    void commentsAreAnsweredOneLevelDeepAndLikedOncePerAccount() throws Exception {
        var story = send(post(ROOT + "/me/posts"), "comment-author-" + UUID.randomUUID(), false,
                Map.of("body", "Final tonight", "publish", true));
        String storyId = story.path("id").asText();
        String writings = ROOT + "/members/" + story.path("authorId").asText() + "/posts";
        String comments = ROOT + "/me/posts/" + storyId + "/comments";
        var first = send(post(comments), "fan", false, Map.of("body", "Phantom 4-1", "asPage", false));
        String firstId = first.path("id").asText();
        var reply = send(post(comments), "other-fan", false,
                Map.of("body", "More like 4-3", "asPage", false, "parentId", firstId));
        assertThat(reply.path("parentId").asText()).isEqualTo(firstId);
        mvc.perform(as(post(comments), "fan", false).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(
                        Map.of("body", "Too deep", "asPage", false, "parentId", reply.path("id").asText()))))
                .andExpect(status().isUnprocessableEntity());

        String like = ROOT + "/me/comments/" + firstId + "/like";
        mvc.perform(post(like).contentType(MediaType.APPLICATION_JSON).content("{\"liked\":true}"))
                .andExpect(status().isUnauthorized());
        send(post(like), "other-fan", false, Map.of("liked", true));
        assertThat(send(post(like), "other-fan", false, Map.of("liked", true)).path("likes").asLong()).isEqualTo(1);
        assertThat(send(post(like), "third-fan", false, Map.of("liked", true)).path("likes").asLong()).isEqualTo(2);
        assertThat(send(post(like), "third-fan", false, Map.of("liked", false)).path("likes").asLong()).isEqualTo(1);

        mvc.perform(get(ROOT + "/posts/" + storyId + "/comments")).andExpect(jsonPath("$.items[0].likes").value(1))
                .andExpect(jsonPath("$.items[0].liked").value(false))
                .andExpect(jsonPath("$.items[0].parentId").isEmpty())
                .andExpect(jsonPath("$.items[1].parentId").value(firstId));
        var mine = send(get(comments), "other-fan", false, null);
        assertThat(mine.path("items").get(0).path("liked").asBoolean()).isTrue();
        assertThat(mine.path("items").get(1).path("own").asBoolean()).isTrue();
        mvc.perform(get(comments)).andExpect(status().isUnauthorized());

        hideByReport(storyId, firstId);
        mvc.perform(get(ROOT + "/posts/" + storyId + "/comments")).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(writings)).andExpect(jsonPath("$.items[0].post.comments").value(0));
        mvc.perform(as(post(ROOT + "/me/posts/" + storyId + "/comments"), "fan", false)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("body", "As a page", "asPage", true))))
                .andExpect(status().isUnprocessableEntity());
        for (var hidden : List.of(firstId, reply.path("id").asText())) {
            mvc.perform(as(post(ROOT + "/me/comments/" + hidden + "/like"), "late-fan", false)
                    .contentType(MediaType.APPLICATION_JSON).content("{\"liked\":true}"))
                    .andExpect(status().isNotFound());
        }
    }

    @Test
    void readersKeepOneReactionPerPostAndCountsGoByKind() throws Exception {
        var story = send(post(ROOT + "/me/posts"), "reaction-author-" + UUID.randomUUID(), false,
                Map.of("body", "Reactions", "publish", true));
        String writings = "/members/" + story.path("authorId").asText() + "/posts";
        String like = ROOT + "/me/posts/" + story.path("id").asText() + "/like";

        send(post(like), "fan", false, Map.of("liked", true, "reaction", "HAHA"));
        send(post(like), "other-fan", false, Map.of("liked", true));
        var changed = send(post(like), "fan", false, Map.of("liked", true, "reaction", "LOVE"));

        assertThat(changed.path("reaction").asText()).isEqualTo("LOVE");
        assertThat(changed.path("likes").asLong()).isEqualTo(2);
        assertThat(changed.path("reactions").path("LOVE").asLong()).isEqualTo(1);
        assertThat(changed.path("reactions").path("LIKE").asLong()).isEqualTo(1);
        assertThat(changed.path("reactions").has("HAHA")).isFalse();
        mvc.perform(as(get(ROOT + "/me" + writings), "fan", false))
                .andExpect(jsonPath("$.items[0].post.reaction").value("LOVE"))
                .andExpect(jsonPath("$.items[0].post.liked").value(true));
        mvc.perform(get(ROOT + writings)).andExpect(jsonPath("$.items[0].post.reaction").isEmpty())
                .andExpect(jsonPath("$.items[0].post.reactions.LOVE").value(1));
        mvc.perform(as(post(like), "fan", false).contentType(MediaType.APPLICATION_JSON)
                .content("{\"liked\":true,\"reaction\":\"MEH\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void aNewReactionToACommentReplacesTheReadersFirst() throws Exception {
        var story = send(post(ROOT + "/me/posts"), "comment-reaction-author", false,
                Map.of("body", "Talk", "publish", true));
        String storyId = story.path("id").asText();
        var comment = send(post(ROOT + "/me/posts/" + storyId + "/comments"), "talker", false,
                Map.of("body", "Hello", "asPage", false));
        String like = ROOT + "/me/comments/" + comment.path("id").asText() + "/like";

        send(post(like), "fan", false, Map.of("liked", true, "reaction", "WOW"));
        var changed = send(post(like), "fan", false, Map.of("liked", true, "reaction", "SAD"));

        assertThat(changed.path("likes").asLong()).isEqualTo(1);
        assertThat(changed.path("reaction").asText()).isEqualTo("SAD");
        mvc.perform(as(get(ROOT + "/me/posts/" + storyId + "/comments"), "fan", false))
                .andExpect(jsonPath("$.items[0].reaction").value("SAD"))
                .andExpect(jsonPath("$.items[0].reactions.SAD").value(1));
    }

    @Test
    void writersGetAPublicMemberPageWithTheirPublishedPosts() throws Exception {
        String writer = "member-" + UUID.randomUUID();
        var story = send(post(ROOT + "/me/posts"), writer, false, Map.of("body", "My first post", "publish", true));
        var comment = send(post(ROOT + "/me/posts/" + story.path("id").asText() + "/comments"), writer, false,
                Map.of("body", "And a comment", "asPage", false));
        send(post(ROOT + "/me/posts"), writer, false, Map.of("body", "Not yet", "publish", false));
        String memberId = send(get(ROOT + "/me/member"), writer, false, null).path("id").asText();

        assertThat(story.path("authorId").asText()).isEqualTo(memberId);
        assertThat(comment.path("authorId").asText()).isEqualTo(memberId);
        mvc.perform(get(ROOT + "/members/" + memberId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value(writer)).andExpect(jsonPath("$.posts").value(1))
                .andExpect(jsonPath("$.comments").value(1));
        mvc.perform(get(ROOT + "/members/" + memberId + "/posts")).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].post.body").value("My first post"))
                .andExpect(jsonPath("$.items[0].post.authorId").value(memberId))
                .andExpect(jsonPath("$.items[0].page").isEmpty());
    }

    @Test
    void aMemberPageAndWhatTheMemberWritesNameTheirProfileCard() throws Exception {
        String writer = "carded-" + UUID.randomUUID();
        String card = MemberProfileKey.of(ApiCalls.ISSUER + "\n" + writer).toString();

        var story = send(post(ROOT + "/me/posts"), writer, false, Map.of("body", "Cover chosen", "publish", true));
        var comment = send(post(ROOT + "/me/posts/" + story.path("id").asText() + "/comments"), writer, false,
                Map.of("body", "Looks good", "asPage", false));

        assertThat(story.path("authorProfileKey").asText()).isEqualTo(card);
        assertThat(comment.path("authorProfileKey").asText()).isEqualTo(card);
        mvc.perform(get(ROOT + "/members/" + story.path("authorId").asText()))
                .andExpect(jsonPath("$.profileKey").value(card));
    }

    @Test
    void aHiddenMemberPageIsMissingAndItsWritingLinksNowhere() throws Exception {
        String writer = "quiet-" + UUID.randomUUID();
        String words = "quiet" + UUID.randomUUID().toString().substring(0, 8);
        var story = send(post(ROOT + "/me/posts"), writer, false, Map.of("body", "Keep " + words, "publish", true));
        String storyId = story.path("id").asText();
        send(post(ROOT + "/me/posts/" + storyId + "/comments"), writer, false,
                Map.of("body", "Me too", "asPage", false));
        String memberId = story.path("authorId").asText();

        var hidden = send(put(ROOT + "/me/member"), writer, false, Map.of("hidden", true));

        assertThat(hidden.path("id").asText()).isEqualTo(memberId);
        assertThat(hidden.path("hidden").asBoolean()).isTrue();
        mvc.perform(get(ROOT + "/members/" + memberId)).andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/members/" + memberId + "/posts")).andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/posts?q=" + words)).andExpect(jsonPath("$.items[0].post.authorId").isEmpty())
                .andExpect(jsonPath("$.items[0].post.authorProfileKey").isEmpty());
        mvc.perform(get(ROOT + "/posts/" + storyId + "/comments")).andExpect(jsonPath("$.items[0].authorId").isEmpty())
                .andExpect(jsonPath("$.items[0].authorProfileKey").isEmpty());
        send(put(ROOT + "/me/member"), writer, false, Map.of("hidden", false));
        mvc.perform(get(ROOT + "/members/" + memberId)).andExpect(status().isOk());
    }

    @Test
    void aMemberRegionShowsWithTheirWritingUntilTheyClearIt() throws Exception {
        String writer = "regional-" + UUID.randomUUID();
        var story = send(post(ROOT + "/me/posts"), writer, false, Map.of("body", "From Hanoi", "publish", true));
        String memberId = story.path("authorId").asText();
        var region = new HashMap<String, Object>();
        region.put("hidden", false);
        region.put("region", "VN");

        var chosen = send(put(ROOT + "/me/member"), writer, false, region);

        assertThat(chosen.path("region").asText()).isEqualTo("VN");
        mvc.perform(get(ROOT + "/members/" + memberId + "/posts"))
                .andExpect(jsonPath("$.items[0].post.authorRegion").value("VN"));
        mvc.perform(get(ROOT + "/members/" + memberId)).andExpect(jsonPath("$.region").value("VN"));
        region.put("region", "XX");
        mvc.perform(as(put(ROOT + "/me/member"), writer, false).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(region))).andExpect(status().isUnprocessableEntity());
        region.put("region", null);
        send(put(ROOT + "/me/member"), writer, false, region);
        mvc.perform(get(ROOT + "/members/" + memberId)).andExpect(jsonPath("$.region").isEmpty());
    }

    @Test
    void readersWhoNeverWroteHaveNoMemberPageUntilTheyChooseItsVisibility() throws Exception {
        String reader = "reader-" + UUID.randomUUID();

        var before = send(get(ROOT + "/me/member"), reader, false, null);
        var chosen = send(put(ROOT + "/me/member"), reader, false, Map.of("hidden", true));

        assertThat(before.path("id").isNull()).isTrue();
        assertThat(chosen.path("id").isNull()).isFalse();
        assertThat(send(get(ROOT + "/me/member"), reader, false, null).path("hidden").asBoolean()).isTrue();
        mvc.perform(get(ROOT + "/me/member")).andExpect(status().isUnauthorized());
    }

    @Test
    void readersFollowAPublishedCompetitionAndFindItAmongTheirFollows() throws Exception {
        var competition = CompetitionFixture.published(new ApiCalls(mvc, json));
        String reader = "competition-fan-" + UUID.randomUUID();
        String follow = ROOT + "/me/follows/competitions/" + competition.id();

        var followed = send(post(follow), reader, false, Map.of("following", true));

        assertThat(followed.path("following").asBoolean()).isTrue();
        assertThat(followed.path("followers").asLong()).isEqualTo(1);
        mvc.perform(get(ROOT + "/follows/competitions/" + competition.id())).andExpect(status().isOk())
                .andExpect(jsonPath("$.followers").value(1)).andExpect(jsonPath("$.following").isEmpty());
        mvc.perform(as(get(ROOT + "/me/follows/entities"), reader, false))
                .andExpect(jsonPath("$.items[0].kind").value("competitions"))
                .andExpect(jsonPath("$.items[0].id").value(competition.id()))
                .andExpect(jsonPath("$.items[0].name").value("Cup"));
        assertThat(send(post(follow), reader, false, Map.of("following", false)).path("followers").asLong())
                .isZero();
    }

    @Test
    void onlyWhatIsOnShowCanBeFollowed() throws Exception {
        var draft = CompetitionFixture.draft(new ApiCalls(mvc, json));

        mvc.perform(as(post(ROOT + "/me/follows/competitions/" + draft.id()), "fan", false)
                .contentType(MediaType.APPLICATION_JSON).content("{\"following\":true}"))
                .andExpect(status().isNotFound());
        mvc.perform(as(post(ROOT + "/me/follows/teams/" + UUID.randomUUID()), "fan", false)
                .contentType(MediaType.APPLICATION_JSON).content("{\"following\":true}"))
                .andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/follows/leagues/" + UUID.randomUUID())).andExpect(status().isNotFound());
    }

    @Test
    void followersOfATeamWithoutAPageFollowThePageOnceItIsPublished() throws Exception {
        String code = "followed-" + UUID.randomUUID().toString().substring(0, 8);
        var team = send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "TEAM", "code", code,
                "content", Map.of("name", "Followed team", "sources",
                        List.of(Map.of("label", "Source", "url", "https://example.com")))));
        String pageId = team.path("id").asText();
        String teamId = team.path("entityId").asText();
        send(post(ROOT + "/me/follows/teams/" + teamId), "early-fan", false, Map.of("following", true));

        send(post(ROOT + "/admin/pages/" + pageId + "/publish"), "editor", true, Map.of("version", 0));

        mvc.perform(get(ROOT + "/pages/" + pageId)).andExpect(jsonPath("$.followers").value(1));
        mvc.perform(as(get(ROOT + "/me/pages/" + pageId), "early-fan", false))
                .andExpect(jsonPath("$.following").value(true));
        mvc.perform(get(ROOT + "/follows/teams/" + teamId)).andExpect(jsonPath("$.followers").value(0));
    }

    @Test
    void publishingATeamsPageKeepsTheLogosTheTeamUsedBefore() throws Exception {
        String code = "former-" + UUID.randomUUID().toString().substring(0, 8);
        var page = send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "TEAM", "code", code,
                "content", Map.of("name", "Former logos team", "sources",
                        List.of(Map.of("label", "Source", "url", "https://example.com")))));
        String teamId = page.path("entityId").asText();
        var team = send(get(ROOT + "/admin/teams/" + teamId), "editor", true, null);
        var content = (ObjectNode) team.path("content");
        content.set("formerLogos", json.valueToTree(List.of(Map.of("url", "https://img.example.test/old-logo.png",
                "label", "Old name", "usedUntil", "2019"))));
        send(put(ROOT + "/admin/teams/" + teamId), "editor", true,
                Map.of("version", team.path("version").asLong(), "content", content));

        send(post(ROOT + "/admin/pages/" + page.path("id").asText() + "/publish"), "editor", true,
                Map.of("version", 0));

        mvc.perform(as(get(ROOT + "/admin/teams/" + teamId), "editor", true))
                .andExpect(jsonPath("$.content.name").value("Former logos team"))
                .andExpect(jsonPath("$.content.formerLogos[0].label").value("Old name"));
        mvc.perform(get(ROOT + "/teams/" + teamId + "/former-logos"))
                .andExpect(jsonPath("$.items[0].url").value("https://img.example.test/old-logo.png"));
    }

    @Test
    void aPlayersPostsCarryTheTeamTheyPlayForNow() throws Exception {
        String word = "badge" + UUID.randomUUID().toString().substring(0, 8);
        String owner = "badge-owner-" + UUID.randomUUID();
        var player = send(post(ROOT + "/admin/pages"), "editor", true, Map.of("kind", "PLAYER", "code", word,
                "content", Map.of("name", "Badge player", "country", "VN", "sources",
                        List.of(Map.of("label", "Source", "url", "https://example.com")))));
        String playerId = player.path("id").asText();
        send(post(ROOT + "/admin/pages/" + playerId + "/publish"), "editor", true, Map.of("version", 0));
        var roster = new HashMap<String, Object>();
        roster.put("name", "Badge team");
        roster.put("sources", List.of(Map.of("label", "Source", "url", "https://example.com")));
        roster.put("roster", List.of(Map.of("pageId", playerId, "name", "Badge player", "role", "Jungle", "standing",
                "ACTIVE")));
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", word + "-team", "content", roster));
        send(post(ROOT + "/admin/pages/" + team.path("id").asText() + "/publish"), "editor", true,
                Map.of("version", 0));
        var issued = send(post(ROOT + "/admin/pages/" + playerId + "/handover"), "publisher", true, null);
        accept(issued.path("token").asText(), owner).andExpect(status().isOk());

        send(post(ROOT + "/me/pages/" + playerId + "/posts"), owner, false,
                Map.of("body", "Training " + word, "asPage", true, "publish", true));

        mvc.perform(get(ROOT + "/posts?q=" + word)).andExpect(jsonPath("$.items[0].page.kind").value("PLAYER"))
                .andExpect(jsonPath("$.items[0].page.team.name").value("Badge team"))
                .andExpect(jsonPath("$.items[0].page.team.code").value(word + "-team"))
                .andExpect(jsonPath("$.items[0].page.country").value("VN"));
    }

    @Test
    void aMemberPageListsTheirCommentsAndThePostsTheyReactedTo() throws Exception {
        String writer = "tabs-writer-" + UUID.randomUUID();
        String fan = "tabs-fan-" + UUID.randomUUID();
        var story = send(post(ROOT + "/me/posts"), writer, false,
                Map.of("kind", "NEWS", "title", "Final week", "body", "Who wins?", "publish", true));
        String storyId = story.path("id").asText();
        var said = send(post(ROOT + "/me/posts/" + storyId + "/comments"), fan, false,
                Map.of("body", "Phantom, easily", "asPage", false));
        send(post(ROOT + "/me/posts/" + storyId + "/like"), fan, false, Map.of("liked", true, "reaction", "WOW"));
        send(post(ROOT + "/me/comments/" + said.path("id").asText() + "/like"), writer, false, Map.of("liked", true));
        String fanId = said.path("authorId").asText();

        mvc.perform(get(ROOT + "/members/" + fanId + "/comments")).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].comment.body").value("Phantom, easily"))
                .andExpect(jsonPath("$.items[0].post.id").value(storyId))
                .andExpect(jsonPath("$.items[0].post.title").value("Final week"))
                .andExpect(jsonPath("$.items[0].post.pageId").isEmpty());
        mvc.perform(get(ROOT + "/members/" + fanId + "/likes")).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].post.id").value(storyId))
                .andExpect(jsonPath("$.items[0].post.reaction").isEmpty());
        mvc.perform(as(get(ROOT + "/me/members/" + fanId + "/likes"), fan, false))
                .andExpect(jsonPath("$.items[0].post.reaction").value("WOW"));
        mvc.perform(get(ROOT + "/members/" + fanId)).andExpect(jsonPath("$.likesReceived").value(1));
        mvc.perform(get(ROOT + "/members/" + story.path("authorId").asText()))
                .andExpect(jsonPath("$.likesReceived").value(1));
        mvc.perform(get(ROOT + "/posts/" + storyId)).andExpect(jsonPath("$.post.title").value("Final week"))
                .andExpect(jsonPath("$.page").isEmpty());
        mvc.perform(as(get(ROOT + "/me/posts/" + storyId), fan, false))
                .andExpect(jsonPath("$.post.reaction").value("WOW"));
    }

    @Test
    void membersFollowMembersAndTheirPagesListBothSides() throws Exception {
        String star = "follow-star-" + UUID.randomUUID();
        String fan = "follow-fan-" + UUID.randomUUID();
        String pageId = publishedOrganization("Followed by a fan");
        var story = send(post(ROOT + "/me/posts"), star, false, Map.of("body", "Star post", "publish", true));
        String starId = story.path("authorId").asText();
        String follow = ROOT + "/me/members/" + starId + "/follow";

        var followed = send(post(follow), fan, false, Map.of("following", true));
        send(post(follow), fan, false, Map.of("following", true));
        send(post(ROOT + "/me/pages/" + pageId + "/follow"), fan, false, Map.of("following", true));
        String fanId = send(get(ROOT + "/me/member"), fan, false, null).path("id").asText();

        assertThat(followed.path("followers").asLong()).isEqualTo(1);
        mvc.perform(as(post(ROOT + "/me/members/" + fanId + "/follow"), fan, false)
                .contentType(MediaType.APPLICATION_JSON).content("{\"following\":true}"))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(get(ROOT + "/members/" + starId)).andExpect(jsonPath("$.followers").value(1))
                .andExpect(jsonPath("$.followed").isEmpty());
        mvc.perform(as(get(ROOT + "/me/members/" + starId), fan, false)).andExpect(jsonPath("$.followed").value(true));
        mvc.perform(get(ROOT + "/members/" + fanId)).andExpect(jsonPath("$.following").value(2));
        mvc.perform(get(ROOT + "/members/" + starId + "/followers")).andExpect(jsonPath("$.items[0].id").value(fanId))
                .andExpect(jsonPath("$.items[0].followed").isEmpty());
        mvc.perform(get(ROOT + "/members/" + fanId + "/following/members"))
                .andExpect(jsonPath("$.items[0].id").value(starId));
        mvc.perform(get(ROOT + "/members/" + fanId + "/following/pages"))
                .andExpect(jsonPath("$.items[0].id").value(pageId));
        var feed = send(get(ROOT + "/me/feed?following=true&size=100"), fan, false, null);
        assertThat(feed.path("items")).extracting(item -> item.path("post").path("body").asText())
                .contains("Star post");

        send(post(follow), fan, false, Map.of("following", false));
        mvc.perform(get(ROOT + "/members/" + starId)).andExpect(jsonPath("$.followers").value(0));
    }

    @Test
    void anonymousReadersFollowTheCrossPageFeedWhileFollowsAndSuggestionsNeedAnAccount() throws Exception {
        String followed = ownedOrganization("Followed organization", "feed-writer");
        String other = ownedOrganization("Other organization", "feed-writer");
        var news = send(post(ROOT + "/me/pages/" + followed + "/posts"), "feed-writer", false,
                Map.of("body", "Followed news", "asPage", true, "publish", true));
        send(post(ROOT + "/me/pages/" + other + "/posts"), "feed-writer", false,
                Map.of("body", "Other news", "asPage", true, "publish", true));
        send(post(ROOT + "/me/pages/" + other + "/posts"), "feed-writer", false,
                Map.of("body", "Draft news", "asPage", true, "publish", false));
        String newsId = news.path("id").asText();
        send(post(ROOT + "/me/posts/" + newsId + "/comments"), "feed-reader", false,
                Map.of("body", "First", "asPage", false));
        send(post(ROOT + "/me/posts/" + newsId + "/like"), "feed-reader", false, Map.of("liked", true));

        mvc.perform(get(ROOT + "/posts?size=100")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].post.body").value("Other news"))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Followed news')].post.comments").value(1))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Followed news')].post.likes").value(1))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Followed news')].post.liked").value(false))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Followed news')].page.name")
                        .value("Followed organization"))
                .andExpect(jsonPath("$.items[?(@.post.body == 'Draft news')]").isEmpty());
        mvc.perform(get(ROOT + "/pages/" + followed + "/posts")).andExpect(jsonPath("$.items[0].comments").value(1));
        mvc.perform(get(ROOT + "/posts?following=true")).andExpect(status().isBadRequest());
        for (var path : List.of("/me/feed", "/me/follows", "/me/suggestions", "/me/notifications/unread")) {
            mvc.perform(get(ROOT + path)).andExpect(status().isUnauthorized());
        }

        send(post(ROOT + "/me/pages/" + followed + "/follow"), "feed-reader", false, Map.of("following", true));
        var following = send(get(ROOT + "/me/feed?following=true&size=100"), "feed-reader", false, null);
        assertThat(following.path("items")).extracting(item -> item.path("post").path("body").asText())
                .containsExactly("Followed news");
        assertThat(following.path("items").get(0).path("post").path("liked").asBoolean()).isTrue();
        var everything = send(get(ROOT + "/me/feed?size=100"), "feed-writer", false, null);
        assertThat(everything.path("items")).extracting(item -> item.path("post").path("body").asText())
                .contains("Followed news", "Other news").doesNotContain("Draft news");
        mvc.perform(as(get(ROOT + "/me/follows"), "feed-reader", false))
                .andExpect(jsonPath("$.totalElements").value(1)).andExpect(jsonPath("$.items[0].id").value(followed));
        var suggestions = send(get(ROOT + "/me/suggestions?size=100"), "feed-reader", false, null);
        assertThat(suggestions.path("items")).extracting(item -> item.path("id").asText()).contains(other)
                .doesNotContain(followed);

        var current = send(get(ROOT + "/admin/pages/" + other), "editor", true, null);
        send(post(ROOT + "/admin/pages/" + other + "/withdraw"), "publisher", true,
                Map.of("version", current.path("version").asLong()));
        mvc.perform(get(ROOT + "/posts?size=100")).andExpect(jsonPath("$.items[?(@.post.body == 'Other news')]")
                .isEmpty());

        // Two pages handed over to the writer and one comment on their news.
        mvc.perform(as(get(ROOT + "/me/notifications/unread"), "feed-writer", false))
                .andExpect(jsonPath("$.unread").value(3));
        send(post(ROOT + "/me/notifications/read-all"), "feed-writer", false, null);
        mvc.perform(as(get(ROOT + "/me/notifications/unread"), "feed-writer", false))
                .andExpect(jsonPath("$.unread").value(0));
        mvc.perform(as(get(ROOT + "/me/notifications"), "feed-writer", false))
                .andExpect(jsonPath("$.items[0].read").value(true));
    }

    private String publishedOrganization(String name) throws Exception {
        var page = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "feed-" + UUID.randomUUID(), "content", Map.of("name", name,
                        "sources", List.of(Map.of("label", "Official", "url", "https://example.com")))));
        String id = page.path("id").asText();
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true,
                Map.of("version", page.path("version").asLong()));
        return id;
    }

    @Test
    void postsCarryKindsImagesAndOnePinPerPage() throws Exception {
        String owner = "kinds-owner-" + UUID.randomUUID();
        String id = ownedOrganization("Kinds " + UUID.randomUUID(), owner);
        String posts = ROOT + "/me/pages/" + id + "/posts";
        String word = "kw" + UUID.randomUUID().toString().substring(0, 8);
        String asset = UUID.randomUUID().toString();
        String image = "https://cdn.example/assets/" + asset + "/" + UUID.randomUUID() + ".png";

        perform(post(posts), owner, Map.of("kind", "NEWS", "body", "No title", "asPage", true, "publish", true))
                .andExpect(status().isUnprocessableEntity());
        perform(post(posts), owner, Map.of("kind", "VIDEO", "body", "", "asPage", true, "publish", true))
                .andExpect(status().isUnprocessableEntity());
        perform(post(posts), owner, Map.of("kind", "PODCAST", "body", "Unknown", "asPage", true, "publish", true))
                .andExpect(status().isUnprocessableEntity());
        perform(post(posts), owner, Map.of("body", "Too many", "imageUrls", Collections.nCopies(5, image), "asPage",
                true, "publish", true)).andExpect(status().isUnprocessableEntity());

        var news = send(post(posts), owner, false,
                Map.of("kind", "NEWS", "title", "Lịch " + word, "body", "Tuần 3", "asPage", true, "publish", true));
        var video = send(post(posts), owner, false, Map.of("kind", "VIDEO", "body", "", "videoUrl",
                "https://www.youtube.com/watch?v=example", "imageUrls", List.of(image), "asPage", true, "publish",
                true));
        assertThat(news.path("kind").asText()).isEqualTo("NEWS");
        assertThat(video.path("imageUrls").get(0).asText()).isEqualTo(image);
        mvc.perform(as(get(ROOT + "/admin/media-assets/" + asset + "/usage"), "editor", true))
                .andExpect(jsonPath("$.references").value(1));

        mvc.perform(get(ROOT + "/posts?kind=VIDEO&size=100"))
                .andExpect(jsonPath("$.items[?(@.post.kind != 'VIDEO')]").isEmpty());
        mvc.perform(get(ROOT + "/posts?q=" + word)).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].post.id").value(news.path("id").asText()));
        mvc.perform(get(ROOT + "/posts?q=%25")).andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(ROOT + "/posts?kind=PODCAST")).andExpect(status().isUnprocessableEntity());

        String pin = posts + "/%s/pin";
        send(post(pin.formatted(news.path("id").asText())), owner, false, Map.of("pinned", true));
        mvc.perform(get(ROOT + "/pages/" + id + "/posts"))
                .andExpect(jsonPath("$.items[0].id").value(news.path("id").asText()))
                .andExpect(jsonPath("$.items[0].pinned").value(true));
        send(post(pin.formatted(video.path("id").asText())), owner, false, Map.of("pinned", true));
        mvc.perform(get(ROOT + "/pages/" + id + "/posts"))
                .andExpect(jsonPath("$.items[0].id").value(video.path("id").asText()))
                .andExpect(jsonPath("$.items[?(@.pinned == true)].id").value(video.path("id").asText()));
        perform(post(pin.formatted(news.path("id").asText())), "outsider-" + UUID.randomUUID(), Map.of("pinned", true))
                .andExpect(status().isForbidden());
        var personal = send(post(ROOT + "/me/posts"), "fan-" + UUID.randomUUID(), false,
                Map.of("body", "Fan post", "publish", true));
        perform(post(pin.formatted(personal.path("id").asText())), owner, Map.of("pinned", true))
                .andExpect(status().isNotFound());

        send(post(ROOT + "/me/pages/" + id + "/moderate"), "moderator", true,
                Map.of("postId", video.path("id").asText(), "hidden", true));
        mvc.perform(get(ROOT + "/pages/" + id + "/posts"))
                .andExpect(jsonPath("$.items[?(@.pinned == true)]").isEmpty());
    }

    @Test
    void liveBroadcastsNotifyFollowersOnceAndEditorsCanEndThem() throws Exception {
        String owner = "live-owner-" + UUID.randomUUID();
        String fan = "live-fan-" + UUID.randomUUID();
        String id = ownedOrganization("Live " + UUID.randomUUID(), owner);
        String live = ROOT + "/me/pages/" + id + "/live";
        send(post(ROOT + "/me/pages/" + id + "/follow"), fan, false, Map.of("following", true));

        perform(put(live), fan, Map.of("url", "https://www.youtube.com/live/abc", "title", "Tuần 3"))
                .andExpect(status().isForbidden());
        perform(put(live), owner, Map.of("url", "ftp://example.com/live", "title", "Tuần 3"))
                .andExpect(status().isUnprocessableEntity());
        send(put(live), owner, false, Map.of("url", "https://www.youtube.com/live/abc", "title", "Tuần 3"));
        var started = send(get(ROOT + "/pages/" + id), fan, false, null).path("live");
        assertThat(started.path("title").asText()).isEqualTo("Tuần 3");
        mvc.perform(get(ROOT + "/live?size=100"))
                .andExpect(jsonPath("$.items[?(@.id == '" + id + "')].live.url")
                        .value("https://www.youtube.com/live/abc"));

        send(put(live), owner, false, Map.of("url", "https://www.youtube.com/live/def", "title", "Tuần 3 · hiệp 2"));
        var updated = send(get(ROOT + "/pages/" + id), fan, false, null).path("live");
        assertThat(updated.path("url").asText()).isEqualTo("https://www.youtube.com/live/def");
        assertThat(updated.path("startedAt").asText()).isEqualTo(started.path("startedAt").asText());
        mvc.perform(as(get(ROOT + "/me/notifications"), fan, false)).andExpect(jsonPath("$.totalElements").value(1));

        perform(post(ROOT + "/admin/pages/" + id + "/live/end"), "not-editor-" + UUID.randomUUID(), null)
                .andExpect(status().isForbidden());
        send(post(ROOT + "/admin/pages/" + id + "/live/end"), "editor", true, null);
        mvc.perform(get(ROOT + "/pages/" + id)).andExpect(jsonPath("$.live").isEmpty());
        mvc.perform(get(ROOT + "/live?size=100")).andExpect(jsonPath("$.items[?(@.id == '" + id + "')]").isEmpty());

        send(put(ROOT + "/admin/pages/" + id + "/live"), "editor", true,
                Map.of("url", "https://www.facebook.com/live/xyz", "title", "Chung kết"));
        mvc.perform(as(get(ROOT + "/me/notifications"), fan, false)).andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void notificationsCarryAKindAndItsParametersWhileOlderSentencesStayReadable() throws Exception {
        String owner = "kind-owner-" + UUID.randomUUID();
        String fan = "kind-fan-" + UUID.randomUUID();
        String name = "Kinds " + UUID.randomUUID();
        String id = ownedOrganization(name, owner);
        send(post(ROOT + "/me/pages/" + id + "/follow"), fan, false, Map.of("following", true));
        jdbc.update("""
                INSERT INTO community.notification(id, actor, page_id, message, created_at)
                VALUES (?, ?, ?, 'Bài viết của bạn có bình luận mới.', now() - interval '1 day')
                """, UUID.randomUUID(), ApiCalls.ISSUER + "\n" + fan, UUID.fromString(id));

        var news = send(post(ROOT + "/me/pages/" + id + "/posts"), owner, false,
                Map.of("body", "Official news", "asPage", true, "publish", true));
        send(put(ROOT + "/me/pages/" + id + "/live"), owner, false,
                Map.of("url", "https://www.youtube.com/live/abc", "title", "Week 3"));
        send(post(ROOT + "/me/posts/" + news.path("id").asText() + "/comments"), fan, false,
                Map.of("body", "Hello", "asPage", false));

        var heard = send(get(ROOT + "/me/notifications"), fan, false, null).path("items");
        assertThat(heard).extracting(item -> item.path("kind").isNull() ? null : item.path("kind").asText())
                .containsExactly("PAGE_LIVE_STARTED", "PAGE_POST_PUBLISHED", null);
        assertThat(heard.get(0).path("parameters").path("pageName").asText()).isEqualTo(name);
        assertThat(heard.get(0).path("parameters").path("title").asText()).isEqualTo("Week 3");
        assertThat(heard.get(0).has("message")).isFalse();
        assertThat(heard.get(1).path("parameters").path("pageName").asText()).isEqualTo(name);
        assertThat(heard.get(2).path("message").asText()).isEqualTo("Bài viết của bạn có bình luận mới.");
        assertThat(heard.get(2).path("parameters").isEmpty()).isTrue();
        var owned = send(get(ROOT + "/me/notifications"), owner, false, null).path("items");
        assertThat(owned).extracting(item -> item.path("kind").asText())
                .containsExactly("POST_COMMENTED", "PAGE_OWNERSHIP_RECEIVED");
        assertThat(owned.get(0).path("parameters").isEmpty()).isTrue();
    }

    @Test
    void achievementsPublishTheirRankBesideTheirWording() throws Exception {
        var content = new HashMap<String, Object>();
        content.put("name", "Ranked team");
        content.put("sources", List.of(Map.of("label", "Source", "url", "https://example.com")));
        content.put("achievements", List.of(
                Map.of("title", "Winter 2026", "placement", "Champion", "place", 1),
                Map.of("title", "Summer 2026", "placement", "Hạng 5-8", "place", 5, "placeTo", 8),
                Map.of("title", "Winter 2026", "placement", "MVP", "award", true),
                Map.of("title", "Spring 2026", "placement", "Á quân")));
        var team = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "ranked-" + UUID.randomUUID(), "content", content));
        String id = team.path("id").asText();
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "editor", true,
                Map.of("version", team.path("version").asLong()));

        var achievements = send(get(ROOT + "/pages/" + id), "reader", false, null).path("content")
                .path("achievements");
        assertThat(achievements.get(0).path("place").asInt()).isEqualTo(1);
        assertThat(achievements.get(0).path("placement").asText()).isEqualTo("Champion");
        assertThat(achievements.get(1).path("place").asInt()).isEqualTo(5);
        assertThat(achievements.get(1).path("placeTo").asInt()).isEqualTo(8);
        assertThat(achievements.get(2).path("award").asBoolean()).isTrue();
        assertThat(achievements.get(2).path("place").isNull()).isTrue();
        assertThat(achievements.get(3).path("place").isNull()).isTrue();
        assertThat(achievements.get(3).path("award").isNull()).isTrue();
    }

    @Test
    void achievementRanksThatCannotHappenAreRejected() throws Exception {
        var impossible = List.<Map<String, Object>>of(
                Map.of("title", "Cup", "placement", "Zeroth", "place", 0),
                Map.of("title", "Cup", "placement", "Hạng 5", "place", 5, "placeTo", 5),
                Map.of("title", "Cup", "placement", "Hạng 5-8", "placeTo", 8),
                Map.of("title", "Cup", "placement", "MVP", "place", 1, "award", true));

        for (var achievement : impossible) {
            var content = Map.of("name", "Impossible team", "achievements", List.of(achievement));
            mvc.perform(as(post(ROOT + "/admin/pages"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(
                            Map.of("kind", "TEAM", "code", "impossible-" + UUID.randomUUID(), "content", content))))
                    .andExpect(status().isUnprocessableEntity())
                    .andExpect(jsonPath("$.code").value("PAGE_INVALID_CONTENT"));
        }
    }

    /** A published organization whose owner received the page through a handover code. */
    /** Hides a member's post, or a comment under it, the only way there is: a report the administrators resolve. */
    private void hideByReport(String postId, String commentId) throws Exception {
        var report = new HashMap<String, Object>();
        report.put("reason", "Spam " + UUID.randomUUID());
        report.put("commentId", commentId);
        send(post(ROOT + "/me/posts/" + postId + "/reports"), "reporter", false, report);
        var queue = send(get(ROOT + "/admin/community-reports?size=100"), "moderator", true, null).path("items");
        for (var waiting : queue) {
            if (waiting.path("reason").asText().equals(report.get("reason"))) {
                assertThat(waiting.path("authorName").asText()).as("who wrote what is reported").isNotBlank();
                assertThat(waiting.path("pageName").isNull()).as("a member's post belongs to no page").isTrue();
                send(post(ROOT + "/admin/community-reports/" + waiting.path("id").asText() + "/resolve"), "moderator",
                        true, Map.of("resolution", "Hidden after review", "hide", true));
            }
        }
    }

    private String ownedOrganization(String name, String owner) throws Exception {
        String id = publishedOrganization(name);
        var issued = send(post(ROOT + "/admin/pages/" + id + "/handover"), "publisher", true, null);
        accept(issued.path("token").asText(), owner).andExpect(status().isOk());
        return id;
    }

    private ResultActions perform(MockHttpServletRequestBuilder request,
            String actor, Object body) throws Exception {
        as(request, actor, false);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return mvc.perform(request);
    }

    private ResultActions accept(String token, String actor) throws Exception {
        return mvc.perform(as(post(ROOT + "/me/invitations/accept"), actor, false)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("token", token))));
    }

    private MockHttpServletRequestBuilder as(MockHttpServletRequestBuilder request, String actor, boolean admin) {
        var roles = admin
                ? List.of(new SimpleGrantedAuthority("tournament:read"), new SimpleGrantedAuthority("tournament:write"),
                        new SimpleGrantedAuthority("tournament:publish"))
                : List.<SimpleGrantedAuthority>of();
        return request
                .with(jwt().jwt(token -> token.subject(actor).issuer("https://identity.example").claim("name", actor))
                        .authorities(roles.toArray(GrantedAuthority[]::new)));
    }

    @Test
    void competitionPlanPublishesAnImmutableSnapshotAndMaterializesIdempotently() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var first = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "first-" + suffix, "name", "First")));
        var second = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "second-" + suffix, "name", "Second")));
        String a = first.path("id").asText(), b = second.path("id").asText();
        var organizationContent = new HashMap<String, Object>();
        organizationContent.put("name", "Original organizer");
        organizationContent.put("avatarUrl", "https://example.com/organizer.png");
        organizationContent.put("sources", List.of(Map.of("label", "Official", "url", "https://example.com")));
        var organization = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "organizer-" + suffix, "content", organizationContent));
        String organizationId = organization.path("id").asText();
        var teamPage = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "TEAM", "code", "team-page-" + suffix, "entityId", a,
                        "content", Map.of("name", "First")));
        var tournament = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "season-" + suffix, "name", "Test season", "region", "VN")));
        String id = tournament.path("id").asText();
        var content = new HashMap<String, Object>();
        content.put("sourceUrl", "https://example.com/rules");
        content.put("entrants",
                List.of(Map.of("teamId", a, "status", "REGISTERED"), Map.of("teamId", b, "status", "REGISTERED")));
        content.put("stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5,
                "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        content.put("organizerPageId", teamPage.path("id").asText());
        mvc.perform(as(put(ROOT + "/admin/competitions/" + id), "editor", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TOURNAMENT_INVALID_CONTENT"));
        content.put("organizerPageId", organizationId);
        content.put("organizer", "Spoofed organizer name");
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", content));
        assertThat(saved.path("content").path("plan").path("organizer").asText()).isEqualTo("Original organizer");
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", organizationId), "editor", true))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(id))
                .andExpect(jsonPath("$.items[0].tournament.name").value("Test season"))
                .andExpect(jsonPath("$.items[0].entrants").value(2))
                .andExpect(jsonPath("$.items[0].publishedAt").isEmpty());
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", organizationId)
                .param("page", "1").param("size", "1"), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", UUID.randomUUID().toString()),
                "editor", true))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(ROOT + "/admin/competitions").param("organizerPageId", organizationId))
                .andExpect(status().isUnauthorized());
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", organizationId), "fan", false))
                .andExpect(status().isForbidden());
        mvc.perform(get(ROOT + "/competitions").param("organizerPageId", organizationId))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", saved.path("version").asLong()))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("TOURNAMENT_INVALID_CONTENT"));
        var publicOrganization = send(post(ROOT + "/admin/pages/" + organizationId + "/publish"), "publisher", true,
                Map.of("version", organization.path("version").asLong()));
        organizationContent.put("name", "Private organizer draft");
        var draftOrganization = send(put(ROOT + "/admin/pages/" + organizationId), "editor", true,
                Map.of("version", publicOrganization.path("version").asLong(), "content", organizationContent));
        mvc.perform(get(ROOT + "/competitions/" + id)).andExpect(status().isNotFound());
        var published = send(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));
        mvc.perform(get(ROOT + "/competitions/" + id))
                .andExpect(jsonPath("$.content.plan.organizer").value("Original organizer"))
                .andExpect(jsonPath("$.content.organizer.name").value("Original organizer"))
                .andExpect(jsonPath("$.content.organizer.logoUrl").value("https://example.com/organizer.png"));
        send(post(ROOT + "/admin/pages/" + organizationId + "/publish"), "publisher", true,
                Map.of("version", draftOrganization.path("version").asLong()));
        mvc.perform(get(ROOT + "/competitions/" + id))
                .andExpect(jsonPath("$.content.organizer.name").value("Original organizer"));
        mvc.perform(as(get(ROOT + "/admin/competitions/" + id), "editor", true))
                .andExpect(jsonPath("$.content.organizer.name").value("Private organizer draft"));
        mvc.perform(get(ROOT + "/competitions?teamId=" + a))
                .andExpect(jsonPath("$.items[0].content.plan.entrants.length()").value(2));
        content.put("notes", "Private draft");
        var preview = send(post(ROOT + "/admin/competitions/preview"), "editor", true,
                Map.of("content", content, "stageCode", "GROUP", "opponent", 3));
        content.put("matches", preview);
        var nextOrganization = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "next-organizer-" + suffix,
                        "content", Map.of("name", "Next organizer")));
        String nextOrganizationId = nextOrganization.path("id").asText();
        content.put("organizerPageId", nextOrganizationId);
        var draft = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", organizationId), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(as(get(ROOT + "/admin/competitions").param("organizerPageId", nextOrganizationId), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].publishedAt").isNotEmpty());
        mvc.perform(get(ROOT + "/competitions").param("organizerPageId", organizationId))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(get(ROOT + "/competitions").param("organizerPageId", nextOrganizationId))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(ROOT + "/competitions/" + id)).andExpect(jsonPath("$.content.plan.matches.length()").value(0));
        var materialized = send(post(ROOT + "/admin/competitions/" + id + "/materialize"), "editor", true,
                Map.of("version", draft.path("version").asLong()));
        var again = send(post(ROOT + "/admin/competitions/" + id + "/materialize"), "editor", true,
                Map.of("version", materialized.path("version").asLong()));
        assertThat(again.path("content").path("plan").path("matches").get(0).path("seriesId").asText())
                .isEqualTo(materialized.path("content").path("plan").path("matches").get(0).path("seriesId").asText());
        mvc.perform(
                as(post(ROOT + "/admin/teams/" + a + "/delete"), "editor", true).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"version\":0}"))
                .andExpect(status().isConflict());
        mvc.perform(as(post(ROOT + "/admin/competitions/" + id + "/publish"), "fan", false)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", again.path("version").asLong()))))
                .andExpect(status().isForbidden());
        send(post(ROOT + "/admin/competitions/" + id + "/withdraw"), "publisher", true,
                Map.of("version", again.path("version").asLong()));
        mvc.perform(get(ROOT + "/competitions/" + id)).andExpect(status().isNotFound());
    }

    @Test
    void theHistoryOfAPlanListsItsSavesAndReadsBackAnEarlierOne() throws Exception {
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "history-" + UUID.randomUUID(), "name", "History", "region", "VN")))
                .path("id").asText();
        var first = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", Map.of("timezone", "Asia/Ho_Chi_Minh", "notes", "First")));
        send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", first.path("version").asLong(), "content",
                        Map.of("timezone", "Asia/Ho_Chi_Minh", "notes", "Second")));

        var history = json.readTree(mvc
                .perform(as(get(ROOT + "/admin/competitions/" + id + "/revisions").param("size", "10"), "editor", true))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].action").value("SAVE")).andReturn().getResponse().getContentAsString());
        var oldest = history.path("items").get(1).path("id").asText();

        mvc.perform(as(get(ROOT + "/admin/competitions/" + id + "/revisions/" + oldest), "editor", true))
                .andExpect(status().isOk()).andExpect(jsonPath("$.notes").value("First"));
        mvc.perform(as(get(ROOT + "/admin/competitions/" + UUID.randomUUID() + "/revisions/" + oldest), "editor", true))
                .andExpect(status().isNotFound());
        mvc.perform(get(ROOT + "/admin/competitions/" + id + "/revisions")).andExpect(status().isUnauthorized());
    }

    @Test
    void generatedMatchesCarryTheirTitleIntoTheirSeriesAndKeepItWhenRenamed() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String a = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "titled-a-" + suffix, "name", "First"))).path("id").asText();
        String b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "titled-b-" + suffix, "name", "Second"))).path("id").asText();
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "titled-" + suffix, "name", "Titled season", "region", "VN")))
                .path("id").asText();
        var content = new HashMap<String, Object>();
        content.put("sourceUrl", "https://example.com/rules");
        content.put("entrants", List.of(Map.of("teamId", a), Map.of("teamId", b)));
        content.put("stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 3,
                "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1)));

        var preview = send(post(ROOT + "/admin/competitions/preview"), "editor", true,
                Map.of("content", content, "stageCode", "GROUP", "opponent", 3));
        assertThat(preview.get(0).path("label").isNull()).isTrue();
        assertThat(preview.get(0).path("title").path("kind").asText()).isEqualTo("ROUND_ROBIN");
        assertThat(preview.get(0).path("title").path("leg").asInt()).isEqualTo(1);
        assertThat(preview.get(0).path("title").path("round").asInt()).isEqualTo(1);
        content.put("matches", preview);
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", content));
        var materialized = send(post(ROOT + "/admin/competitions/" + id + "/materialize"), "editor", true,
                Map.of("version", saved.path("version").asLong()));
        var match = materialized.path("content").path("plan").path("matches").get(0);
        String seriesId = match.path("seriesId").asText();
        var created = send(get(ROOT + "/admin/series/" + seriesId), "editor", true, null).path("content");
        assertThat(created.path("name").isNull()).isTrue();
        assertThat(created.path("title").path("kind").asText()).isEqualTo("ROUND_ROBIN");

        ((ObjectNode) match).put("label", "Opening match");
        content.put("matches", List.of(match));
        send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", materialized.path("version").asLong(), "content", content));
        var named = send(get(ROOT + "/admin/series/" + seriesId), "editor", true, null).path("content");
        assertThat(named.path("name").asText()).isEqualTo("Opening match");
        assertThat(named.path("title").path("kind").asText()).isEqualTo("ROUND_ROBIN");
    }

    @Test
    void aStageKeepsItsRulesAndPatchesAndAStandardDraftLetsNewSeriesRepeatPicks() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String a = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "rules-a-" + suffix, "name", "First"))).path("id").asText();
        String b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "rules-b-" + suffix, "name", "Second"))).path("id").asText();
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "rules-" + suffix, "name", "Ruled season", "region", "VN")))
                .path("id").asText();
        var stage = new HashMap<String, Object>(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN",
                "bestOf", 3, "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1));
        stage.put("draftRule", "STANDARD");
        stage.put("sideSelection", "HOME_FIRST_THEN_LOSER");
        stage.put("rulesNote", "Tie-breaker games are BO1.");
        stage.put("patches", List.of(Map.of("label", "Week 1", "releasedOn", "2026-08-13", "name", "Aug 13 patch",
                "sourceUrl", "https://example.com/patch-notes-13aug26", "seasonName", "S4 2026")));
        var content = new HashMap<String, Object>();
        content.put("sourceUrl", "https://example.com/rules");
        content.put("entrants", List.of(Map.of("teamId", a), Map.of("teamId", b)));
        content.put("stages", List.of(stage));
        content.put("matches", send(post(ROOT + "/admin/competitions/preview"), "editor", true,
                Map.of("content", content, "stageCode", "GROUP", "opponent", 3)));

        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", content));
        var kept = saved.path("content").path("plan").path("stages").get(0);
        assertThat(kept.path("draftRule").asText()).isEqualTo("STANDARD");
        assertThat(kept.path("sideSelection").asText()).isEqualTo("HOME_FIRST_THEN_LOSER");
        assertThat(kept.path("patches").get(0).path("releasedOn").asText()).isEqualTo("2026-08-13");
        assertThat(kept.path("patches").get(0).path("patchId").isNull()).isTrue();

        var materialized = send(post(ROOT + "/admin/competitions/" + id + "/materialize"), "editor", true,
                Map.of("version", saved.path("version").asLong()));
        String seriesId = materialized.path("content").path("plan").path("matches").get(0).path("seriesId").asText();
        var created = send(get(ROOT + "/admin/series/" + seriesId), "editor", true, null).path("content");
        assertThat(created.path("repeatPicksAllowed").asBoolean()).isTrue();
    }

    @Test
    void aStagePatchWithoutAWikiPatchReleaseDayOrSourceIsRejected() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "bare-patch-" + suffix, "name", "Bare patch", "region", "VN")))
                .path("id").asText();
        var stage = new HashMap<String, Object>(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN",
                "bestOf", 3, "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1));
        stage.put("patches", List.of(Map.of("label", "Week 1")));

        mvc.perform(as(put(ROOT + "/admin/competitions/" + id), "editor", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", Map.of("stages", List.of(stage))))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void matchTitlesWithoutAKindOrWithNumbersOutOfRangeAreRejected() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String a = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "untitled-a-" + suffix, "name", "First"))).path("id").asText();
        String b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "untitled-b-" + suffix, "name", "Second"))).path("id").asText();
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content", Map.of("code", "untitled-" + suffix, "name", "Untitled season", "region", "VN")))
                .path("id").asText();

        for (var title : List.<Map<String, Object>>of(Map.of("round", 1), Map.of("kind", "LOWER_ROUND", "round", 0),
                Map.of("kind", "ROUND_ROBIN", "leg", 1, "round", 100))) {
            var content = new HashMap<String, Object>();
            content.put("sourceUrl", "https://example.com/rules");
            content.put("entrants", List.of(Map.of("teamId", a), Map.of("teamId", b)));
            content.put("stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN",
                    "bestOf", 3, "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
            content.put("matches", List.of(Map.of("key", "M1", "stageCode", "GROUP", "round", 1, "bestOf", 3,
                    "a", Map.of("type", "TEAM", "teamId", a), "b", Map.of("type", "TEAM", "teamId", b),
                    "title", title)));
            mvc.perform(as(put(ROOT + "/admin/competitions/" + id), "editor", true)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("TOURNAMENT_INVALID_CONTENT"));
        }
    }

    @Test
    void circuitReferencesResolveNamesAndKeepPublicSeasonsIsolatedFromDrafts() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var circuitContent = new HashMap<String, Object>();
        circuitContent.put("name", "Original circuit");
        circuitContent.put("shortName", "OC");
        circuitContent.put("biography", "The first paragraph.\n\nThe second paragraph.");
        circuitContent.put("sources", List.of(Map.of("label", "Rules", "url", "https://example.com")));
        var circuit = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "CIRCUIT", "code", "circuit-" + suffix, "content", circuitContent));
        String circuitId = circuit.path("id").asText();
        assertThat(circuit.path("entityId").isNull()).isTrue();
        mvc.perform(
                as(get(ROOT + "/admin/pages").param("kind", "CIRCUIT").param("q", "Original circuit"), "editor", true))
                .andExpect(jsonPath("$.items[0].id").value(circuitId));
        var tournament = send(post(ROOT + "/admin/tournaments"), "editor", true,
                Map.of("content",
                        Map.of("code", "circuit-season-" + suffix, "name", "Circuit season", "region", "VN")));
        String id = tournament.path("id").asText();
        var a = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "circuit-a-" + suffix, "name", "First")));
        var b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "circuit-b-" + suffix, "name", "Second")));
        var plan = new HashMap<String, Object>();
        plan.put("circuit", "Spoofed name");
        plan.put("sourceUrl", "https://example.com/rules");
        plan.put("entrants", List.of(Map.of("teamId", a.path("id").asText()), Map.of("teamId", b.path("id").asText())));
        plan.put("stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5,
                "legs", 1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        plan.put("circuitPageId", publishedOrganization("Wrong kind"));
        mvc.perform(as(put(ROOT + "/admin/competitions/" + id), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", plan))))
                .andExpect(status().isBadRequest());
        plan.put("circuitPageId", circuitId);
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", plan));
        assertThat(saved.path("content").path("plan").path("circuit").asText()).isEqualTo("Original circuit");
        mvc.perform(as(get(ROOT + "/admin/competitions").param("circuitPageId", circuitId), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(as(post(ROOT + "/admin/pages/" + circuitId + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}"))
                .andExpect(status().isConflict());
        mvc.perform(as(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", saved.path("version").asLong()))))
                .andExpect(status().isBadRequest());
        var publicCircuit = send(post(ROOT + "/admin/pages/" + circuitId + "/publish"), "publisher", true,
                Map.of("version", circuit.path("version").asLong()));
        circuitContent.put("name", "Private circuit draft");
        send(put(ROOT + "/admin/pages/" + circuitId), "editor", true,
                Map.of("version", publicCircuit.path("version").asLong(), "content", circuitContent));
        var published = send(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));
        mvc.perform(get(ROOT + "/competitions").param("circuitPageId", circuitId))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].content.circuit.name").value("Original circuit"))
                .andExpect(jsonPath("$.items[0].content.circuit.shortName").value("OC"))
                .andExpect(jsonPath("$.items[0].content.circuit.introduction").value("The first paragraph."));
        // A list carries the plan and the teams, not what only the page of the competition shows.
        mvc.perform(get(ROOT + "/competitions").param("circuitPageId", circuitId).param("detail", "LIST"))
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].content.plan.entrants.length()").value(2))
                .andExpect(jsonPath("$.items[0].content.teams.length()").value(2))
                .andExpect(jsonPath("$.items[0].content.players").isEmpty())
                .andExpect(jsonPath("$.items[0].content.series").isEmpty())
                .andExpect(jsonPath("$.items[0].content.rosters").isEmpty());
        mvc.perform(get(ROOT + "/competitions").param("detail", "NOPE")).andExpect(status().isBadRequest());
        mvc.perform(as(get(ROOT + "/admin/competitions/index"), "editor", true)).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + id + "')].circuit").value("Original circuit"))
                .andExpect(jsonPath("$[?(@.id == '" + id + "')].entrants").value(2));
        mvc.perform(as(get(ROOT + "/admin/competitions/index"), "fan", false)).andExpect(status().isForbidden());
        plan.remove("circuitPageId");
        send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", plan));
        mvc.perform(as(get(ROOT + "/admin/competitions").param("circuitPageId", circuitId), "editor", true))
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get(ROOT + "/competitions").param("circuitPageId", circuitId))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void teamsOfPublishedCompetitionsAreListedAsParticipants() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var tournament = send(post(ROOT + "/admin/tournaments"), "editor", true, Map.of("content",
                Map.of("code", "participants-" + suffix, "name", "Participants cup", "region", "VN")));
        String id = tournament.path("id").asText();
        var a = send(post(ROOT + "/admin/teams"), "editor", true, Map.of("content",
                Map.of("code", "participant-a-" + suffix, "name", "Alpha " + suffix, "country", "VN")));
        var b = send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "participant-b-" + suffix, "name", "Beta " + suffix)));
        var plan = Map.of("sourceUrl", "https://example.com/rules",
                "entrants", List.of(Map.of("teamId", a.path("id").asText()), Map.of("teamId", b.path("id").asText())),
                "stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5, "legs",
                        1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        var list = get(ROOT + "/competitions/participants").param("kind", "TEAM").param("q", suffix);
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", plan));
        mvc.perform(list).andExpect(jsonPath("$.totalElements").value(0));

        send(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));

        mvc.perform(list).andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].name").value("Alpha " + suffix))
                .andExpect(jsonPath("$.items[0].country").value("VN"))
                .andExpect(jsonPath("$.items[0].competitions").value(1))
                .andExpect(jsonPath("$.items[0].competitionName").value("Participants cup"));
        mvc.perform(get(ROOT + "/competitions/participants").param("kind", "TEAM").param("q", suffix)
                .param("country", "VN")).andExpect(jsonPath("$.totalElements").value(1));
        mvc.perform(get(ROOT + "/competitions/participants").param("kind", "PLAYER").param("q", suffix))
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void aPublishedCompetitionNamesItsPlayersByNicknameOnly() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String id = send(post(ROOT + "/admin/tournaments"), "editor", true, Map.of("content",
                Map.of("code", "nicknames-" + suffix, "name", "Nickname cup", "region", "VN"))).path("id").asText();
        String team = send(post(ROOT + "/admin/teams"), "editor", true, Map.of("content",
                Map.of("code", "nickname-team-" + suffix, "name", "Nickname team"))).path("id").asText();
        String rival = send(post(ROOT + "/admin/teams"), "editor", true, Map.of("content",
                Map.of("code", "nickname-rival-" + suffix, "name", "Rival team"))).path("id").asText();
        String player = send(post(ROOT + "/admin/players"), "editor", true, Map.of("content",
                Map.of("code", "nickname-" + suffix, "nickname", "Nick " + suffix, "fullName", "Private full name",
                        "birthDate", "2002-03-04")))
                .path("id").asText();
        send(post(ROOT + "/admin/roster-memberships"), "editor", true, Map.of("content",
                Map.of("tournamentId", id, "teamId", team, "playerId", player, "lane", "SUPPORT", "status", "ACTIVE")));
        var plan = Map.of("sourceUrl", "https://example.com/rules",
                "entrants", List.of(Map.of("teamId", team), Map.of("teamId", rival)),
                "stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5, "legs",
                        1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        var saved = send(put(ROOT + "/admin/competitions/" + id), "editor", true,
                Map.of("version", 0, "content", plan));

        send(post(ROOT + "/admin/competitions/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));

        String body = mvc.perform(get(ROOT + "/competitions/" + id)).andExpect(status().isOk())
                .andExpect(jsonPath("$.content.players['" + player + "'].nickname").value("Nick " + suffix))
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("Private full name", "2002-03-04");
    }

    @Test
    void aTeamIsNamedByTheCompetitionThatStartedLast() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var teams = List.of(team("Alpha " + suffix), team("Beta " + suffix));

        publish(tournament("August cup", Map.of("startsOn", "2026-08-29")), teams);
        publish(tournament("December cup", Map.of("startsOn", "2026-12-03")), teams);

        participants("TEAM", suffix).andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].competitions").value(2))
                .andExpect(jsonPath("$.items[0].competitionName").value("December cup"))
                .andExpect(jsonPath("$.items[1].competitionName").value("December cup"));
    }

    @Test
    void aPlayerCarriesTheTeamOfTheCompetitionThatStartedLast() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String former = team("Former team");
        String current = team("Current team");
        String player = send(post(ROOT + "/admin/players"), "editor", true, Map.of("content",
                Map.of("code", "player-" + suffix, "nickname", "Jungler " + suffix))).path("id").asString();
        String september = tournament("September cup", Map.of("startsOn", "2026-09-05"));
        String october = tournament("October cup", Map.of("startsOn", "2026-10-01"));
        for (var line : List.of(Map.of("tournamentId", september, "teamId", former, "playerId", player),
                Map.of("tournamentId", october, "teamId", current, "playerId", player))) {
            send(post(ROOT + "/admin/roster-memberships"), "editor", true, Map.of("content", line));
        }

        publish(september, List.of(former, current));
        publish(october, List.of(former, current));

        participants("PLAYER", suffix).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].competitionName").value("October cup"))
                .andExpect(jsonPath("$.items[0].team.name").value("Current team"));
    }

    @Test
    void aPersonCarriesTheTeamAndTheRoleOfTheCompetitionThatStartedLast() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String former = team("Former team");
        String current = team("Current team");
        String person = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "PERSON", "code", "moving-staff-" + suffix, "content",
                        Map.of("name", "Staff " + suffix, "personRoles", List.of("COACH"))))
                .path("id").asString();

        publish(tournament("August cup", Map.of("startsOn", "2026-08-29", "staff",
                List.of(Map.of("teamId", former, "pageId", person, "role", "COACH")))), List.of(former, current));
        publish(tournament("December cup", Map.of("startsOn", "2026-12-03", "staff",
                List.of(Map.of("teamId", current, "pageId", person, "role", "TEAM_ANALYST")))),
                List.of(former, current));

        participants("PERSON", suffix).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].competitionName").value("December cup"))
                .andExpect(jsonPath("$.items[0].team.name").value("Current team"))
                .andExpect(jsonPath("$.items[0].roles.length()").value(1))
                .andExpect(jsonPath("$.items[0].roles[0]").value("TEAM_ANALYST"));
    }

    @Test
    void participantsOfTheCompetitionThatStartedLastAreListedFirst() throws Exception {
        String suffix = UUID.randomUUID().toString();

        publish(tournament("August cup", Map.of("startsOn", "2026-08-29")),
                List.of(team("Alpha " + suffix), team("Beta " + suffix)));
        publish(tournament("December cup", Map.of("startsOn", "2026-12-03")),
                List.of(team("Yankee " + suffix), team("Zulu " + suffix)));

        participants("TEAM", suffix).andExpect(jsonPath("$.items[0].name").value("Yankee " + suffix))
                .andExpect(jsonPath("$.items[1].name").value("Zulu " + suffix))
                .andExpect(jsonPath("$.items[2].name").value("Alpha " + suffix))
                .andExpect(jsonPath("$.items[3].name").value("Beta " + suffix));
    }

    @Test
    void aStartDateStoredAsTextTakesItsPlaceAmongTheOthers() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String rival = team("Rival");
        String october = tournament("October cup", Map.of("startsOn", "2026-10-01"));
        publish(tournament("August cup", Map.of("startsOn", "2026-08-29")), List.of(team("August " + suffix), rival));
        publish(october, List.of(team("October " + suffix), rival));
        publish(tournament("December cup", Map.of("startsOn", "2026-12-03")),
                List.of(team("December " + suffix), rival));

        jdbc.update("""
                UPDATE tournament.competition_plan
                   SET published_snapshot = jsonb_set(published_snapshot, '{tournament,startsOn}', '"2026-10-01"')
                 WHERE id = ?
                """, UUID.fromString(october));

        participants("TEAM", suffix).andExpect(jsonPath("$.items[0].name").value("December " + suffix))
                .andExpect(jsonPath("$.items[1].name").value("October " + suffix))
                .andExpect(jsonPath("$.items[2].name").value("August " + suffix));
    }

    @Test
    void aCompetitionWithoutAStartDateCountsAsTheOldest() throws Exception {
        String suffix = UUID.randomUUID().toString();
        var teams = List.of(team("Alpha " + suffix), team("Beta " + suffix));

        publish(tournament("Dated cup", Map.of("startsOn", "2026-08-29")), teams);
        publish(tournament("Undated cup", Map.of()), teams);

        participants("TEAM", suffix).andExpect(jsonPath("$.items[0].competitions").value(2))
                .andExpect(jsonPath("$.items[0].competitionName").value("Dated cup"));
    }

    @Test
    void theCountOfParticipantsReadsTheNamesOfTheCompetitionThatStartedLast() throws Exception {
        String suffix = UUID.randomUUID().toString();
        String renamed = team("Wanted " + suffix);
        String kept = team("Wanted " + suffix + " kept");
        publish(tournament("August cup", Map.of("startsOn", "2026-08-29")), List.of(renamed, kept));
        var saved = send(get(ROOT + "/admin/teams/" + renamed), "editor", true, null);
        send(put(ROOT + "/admin/teams/" + renamed), "editor", true, Map.of("version", saved.path("version").asLong(),
                "content", Map.of("code", saved.path("content").path("code").asString(), "name", "Renamed " + suffix)));

        publish(tournament("December cup", Map.of("startsOn", "2026-12-03")), List.of(renamed, kept));

        mvc.perform(get(ROOT + "/competitions/participants").param("kind", "TEAM").param("q", "Wanted " + suffix)
                .param("size", "1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].name").value("Wanted " + suffix + " kept"))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    private String team(String name) throws Exception {
        return send(post(ROOT + "/admin/teams"), "editor", true,
                Map.of("content", Map.of("code", "team-" + UUID.randomUUID(), "name", name))).path("id").asString();
    }

    private String tournament(String name, Map<String, Object> fields) throws Exception {
        var content = new HashMap<>(fields);
        content.put("code", "tournament-" + UUID.randomUUID());
        content.put("name", name);
        content.put("region", "VN");

        return send(post(ROOT + "/admin/tournaments"), "editor", true, Map.of("content", content)).path("id")
                .asString();
    }

    /** Publishes the competition of {@code tournament} between {@code teams}. */
    private void publish(String tournament, List<String> teams) throws Exception {
        var plan = Map.of("sourceUrl", "https://example.com/rules",
                "entrants", teams.stream().map(team -> Map.of("teamId", team)).toList(),
                "stages", List.of(Map.of("code", "GROUP", "name", "Group", "format", "ROUND_ROBIN", "bestOf", 5, "legs",
                        1, "winPoints", 1, "lossPoints", 0, "advance", 1)));
        var saved = send(put(ROOT + "/admin/competitions/" + tournament), "editor", true,
                Map.of("version", 0, "content", plan));

        send(post(ROOT + "/admin/competitions/" + tournament + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));
    }

    private ResultActions participants(String kind, String query) throws Exception {
        return mvc.perform(get(ROOT + "/competitions/participants").param("kind", kind).param("q", query))
                .andExpect(status().isOk());
    }

    @Test
    void circuitPagesAllowEditorialContentAndFollowsButRejectOtherCommunityActions() throws Exception {
        String code = "circuit-info-" + UUID.randomUUID();
        var content = Map.of("name", "Circuit information", "biography", "An editorial competition circuit.",
                "sources", List.of(Map.of("label", "Rules", "url", "https://example.com")));
        var page = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "CIRCUIT", "code", code, "content", content));
        String id = page.path("id").asText();
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "publisher", true, Map.of("version", 0));
        mvc.perform(get(ROOT + "/pages/by-code/" + code))
                .andExpect(jsonPath("$.content.biography").value("An editorial competition circuit."))
                .andExpect(jsonPath("$.represented").value(false))
                .andExpect(jsonPath("$.followers").value(0));

        for (var action : List.of(
                Map.entry("/me/pages/" + id + "/claims", Map.of("evidence", "Official channel")),
                Map.entry("/me/pages/" + id + "/posts", Map.of("body", "Page post", "asPage", true, "publish", true)),
                Map.entry("/me/pages/" + id + "/invitations", Map.of("role", "EDITOR")),
                Map.entry("/admin/pages/" + id + "/handover", Map.of()))) {
            mvc.perform(as(post(ROOT + action.getKey()), "publisher", true)
                    .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(action.getValue())))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("PAGE_ACTION_FORBIDDEN"));
        }
        mvc.perform(get(ROOT + "/pages/" + id + "/posts")).andExpect(status().isForbidden());
        mvc.perform(as(get(ROOT + "/me/suggestions").param("size", "100"), "fan", false))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.kind == 'CIRCUIT')]").isEmpty());
        send(post(ROOT + "/me/pages/" + id + "/follow"), "circuit-fan", false, Map.of("following", true));
        mvc.perform(get(ROOT + "/pages/by-code/" + code)).andExpect(jsonPath("$.followers").value(1));
        mvc.perform(as(get(ROOT + "/me/follows"), "circuit-fan", false))
                .andExpect(jsonPath("$.items[?(@.kind == 'CIRCUIT')].code").value(code));
        send(post(ROOT + "/me/pages/" + id + "/follow"), "fan", false, Map.of("following", false));
        send(post(ROOT + "/me/pages/" + id + "/reports"), "fan", false,
                Map.of("reason", "Please check the circuit introduction against https://example.com"));
        mvc.perform(as(get(ROOT + "/admin/community-reports?size=100"), "publisher", true))
                .andExpect(jsonPath("$.items[?(@.pageId == '" + id + "')].pageName").value("Circuit information"));
        var current = send(get(ROOT + "/admin/pages/" + id), "editor", true, null);
        send(put(ROOT + "/admin/pages/" + id), "editor", true,
                Map.of("version", current.path("version").asLong(), "content", content));
    }

    @Test
    void circuitChannelReferencesRequireOrganizationsAndPreservePublishedSelections() throws Exception {
        var source = List.of(Map.of("label", "Official source", "url", "https://example.com"));
        var organization = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "ORGANIZATION", "code", "channel-org-" + UUID.randomUUID(), "content",
                        Map.of("name", "Channel organization", "sources", source)));
        String organizationId = organization.path("id").asText();
        var content = new HashMap<String, Object>();
        content.put("name", "Circuit with shared channels");
        content.put("sources", source);
        content.put("channelOrganizationId", organizationId);
        var circuit = send(post(ROOT + "/admin/pages"), "editor", true,
                Map.of("kind", "CIRCUIT", "code", "shared-channels-" + UUID.randomUUID(), "content", content));
        String id = circuit.path("id").asText();
        assertThat(circuit.path("content").path("channelOrganizationId").asText()).isEqualTo(organizationId);
        assertThat(circuit.path("content").path("links").size()).isZero();
        mvc.perform(as(post(ROOT + "/admin/pages/" + organizationId + "/delete"), "editor", true)
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}"))
                .andExpect(status().isConflict());
        mvc.perform(as(post(ROOT + "/admin/pages/" + id + "/publish"), "publisher", true)
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}"))
                .andExpect(status().isConflict());

        content.put("channelOrganizationId", id);
        mvc.perform(as(put(ROOT + "/admin/pages/" + id), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                .andExpect(status().isUnprocessableEntity());
        content.put("channelOrganizationId", UUID.randomUUID().toString());
        mvc.perform(as(put(ROOT + "/admin/pages/" + id), "editor", true).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                .andExpect(status().isUnprocessableEntity());
        content.put("channelOrganizationId", organizationId);
        mvc.perform(
                as(put(ROOT + "/admin/pages/" + organizationId), "editor", true).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("version", 0, "content", content))))
                .andExpect(status().isUnprocessableEntity());

        send(post(ROOT + "/admin/pages/" + organizationId + "/publish"), "publisher", true, Map.of("version", 0));
        var published = send(post(ROOT + "/admin/pages/" + id + "/publish"), "publisher", true, Map.of("version", 0));
        content.remove("channelOrganizationId");
        var saved = send(put(ROOT + "/admin/pages/" + id), "editor", true,
                Map.of("version", published.path("version").asLong(), "content", content));
        mvc.perform(get(ROOT + "/pages/" + id))
                .andExpect(jsonPath("$.content.channelOrganizationId").value(organizationId));
        send(post(ROOT + "/admin/pages/" + id + "/publish"), "publisher", true,
                Map.of("version", saved.path("version").asLong()));
        mvc.perform(get(ROOT + "/pages/" + id))
                .andExpect(jsonPath("$.content.channelOrganizationId").isEmpty());
    }

    private JsonNode send(MockHttpServletRequestBuilder request, String actor, boolean admin,
            Object body) throws Exception {
        as(request, actor, admin);
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        var result = mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return json.readTree(result.isEmpty() ? "null" : result);
    }
}
