package com.wikiaov.build.internal.machine.persistence;

import com.wikiaov.build.internal.machine.persistence.entity.MachineRun;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface MachineRunRepository extends JpaRepository<MachineRun, UUID> {
    boolean existsByCode(String code);

    /** Serializes the reviews of one run, so its version moves once for each of them. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from MachineRun r where r.id = :id")
    Optional<MachineRun> lockById(UUID id);
}
