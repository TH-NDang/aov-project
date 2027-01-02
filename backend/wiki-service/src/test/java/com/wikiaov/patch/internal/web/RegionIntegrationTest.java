package com.wikiaov.patch.internal.web;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.wikiaov.DockerBacked;
import com.wikiaov.SeaweedFsTestConfiguration;
import com.wikiaov.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, SeaweedFsTestConfiguration.class})
@ActiveProfiles("test")
@DockerBacked
class RegionIntegrationTest {
    private static final String READER = "/api/wiki/v1/reader-region";

    @Autowired
    MockMvc mvc;

    @Test
    void listsSeededMarketsIncludingLockedGlobalWithoutLogin() throws Exception {
        mvc.perform(get("/api/wiki/v1/regions")).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5))
                .andExpect(jsonPath("$[0].code").value("VN"))
                .andExpect(jsonPath("$[0].available").value(true))
                .andExpect(jsonPath("$[0].timeZone").value("Asia/Ho_Chi_Minh"))
                .andExpect(jsonPath("$[4].code").value("GLOBAL"))
                .andExpect(jsonPath("$[4].available").value(false))
                .andExpect(jsonPath("$[4].unavailableReason").isNotEmpty());
        mvc.perform(get("/api/wiki/v1/regions/VN")).andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("VN"));
    }

    @Test
    void rejectsLockedUnknownAndUnexpectedParameters() throws Exception {
        for (String code : new String[] {"TH", "TW", "ID", "GLOBAL", "UNKNOWN"}) {
            mvc.perform(get("/api/wiki/v1/regions/" + code))
                    .andExpect(status().isUnprocessableEntity())
                    .andExpect(jsonPath("$.code").value("UNSUPPORTED_REGION"));
        }
        mvc.perform(get("/api/wiki/v1/regions?locale=vi-VN")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/wiki/v1/regions/VN?timezone=UTC")).andExpect(status().isBadRequest());
    }

    @Test
    void tellsAReadersRegionByTheirAddressWithoutLogin() throws Exception {
        mvc.perform(get(READER).remoteAddress("14.160.0.1")).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=21600, private"))
                .andExpect(jsonPath("$.code").value("VN"));
        mvc.perform(get(READER).remoteAddress("36.64.0.1")).andExpect(jsonPath("$.code").value("ID"));
        mvc.perform(get(READER).remoteAddress("127.0.0.1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.code").isEmpty());
        mvc.perform(get(READER + "?address=14.160.0.1")).andExpect(status().isBadRequest());
    }
}
