package com.wikiaov.community.community.internal.library.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface VideoChannelRepository extends JpaRepository<VideoChannelRecord, UUID> {
    List<VideoChannelRecord> findAllByOrderByDisplayOrderAscTitleAsc();

    Optional<VideoChannelRecord> findByChannelId(String channelId);
}
