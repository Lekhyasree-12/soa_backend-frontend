package soa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import soa.entity.UserRecord;

public interface UserRecordRepository extends JpaRepository<UserRecord, Long> {
}
