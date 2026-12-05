package com.wikiaov.community.tournament.internal.teamcolors.application;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(TeamColorSettings.class)
class TeamColorConfiguration {
}
