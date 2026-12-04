package com.wikiaov.community.tournament.internal.broadcasts.application;

import com.wikiaov.community.tournament.BroadcastChannels;
import com.wikiaov.community.tournament.internal.archive.application.RegistryArchivePolicy;
import com.wikiaov.community.tournament.internal.broadcasts.persistence.BroadcastFollowRepository;
import com.wikiaov.community.tournament.internal.planning.application.CompetitionInputs;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import com.wikiaov.community.tournament.internal.planning.persistence.PlanRevisionRepository;
import com.wikiaov.community.tournament.internal.registry.application.SeriesRegistry;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import com.wikiaov.community.tournament.internal.registry.persistence.TournamentRepository;
import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Following tournaments' broadcasts (ADR-049), on the system clock. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(BroadcastSettings.class)
class BroadcastConfiguration {
    @Bean
    BroadcastUpdates broadcastUpdates(BroadcastChannels channels, BroadcastFollowRepository follows,
            CompetitionPlanRepository plans, PlanRevisionRepository revisions, TournamentRepository tournaments,
            TeamRepository teams, SeriesRegistry series, CompetitionInputs inputs, RegistryArchivePolicy archives,
            BroadcastSettings settings, PlatformTransactionManager transactions) {
        return new BroadcastUpdates(channels, follows, plans, revisions, tournaments, teams, series, inputs, archives,
                settings, new TransactionTemplate(transactions), Clock.systemUTC());
    }
}
