package com.wikiaov.community.tournament.internal.imagereading.application;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(ImageReaderSettings.class)
class ImageReadingConfiguration {
}
