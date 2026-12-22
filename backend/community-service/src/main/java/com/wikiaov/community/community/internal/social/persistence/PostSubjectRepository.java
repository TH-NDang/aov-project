package com.wikiaov.community.community.internal.social.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** What posts are about; a post's rows go with it. */
public interface PostSubjectRepository extends JpaRepository<PostSubjectRecord, UUID> {

    List<PostSubjectRecord> findByPostIdOrderByPositionAsc(UUID postId);

    List<PostSubjectRecord> findByPostIdInOrderByPostIdAscPositionAsc(Collection<UUID> postIds);
}
