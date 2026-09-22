package soa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import soa.entity.Report;

public interface ReportRepository extends JpaRepository<Report, Long> {

}