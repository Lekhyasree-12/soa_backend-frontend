package soa.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import soa.entity.Report;
import soa.repository.ReportRepository;

@Service
public class ReportService {

    @Autowired
    private ReportRepository reportRepository;

    // Generate Budget Report
    public Report generateReport(Report report) {

        double remaining = report.getBudget() - report.getTotalExpense();
        report.setRemainingBudget(remaining);

        if (remaining >= 0) {
            report.setStatus("Under Budget");
        } else {
            report.setStatus("Over Budget");
        }

        return reportRepository.save(report);
    }

    // Get All Reports
    public List<Report> getAllReports() {
        return reportRepository.findAll();
    }

    // Get Report By ID
    public Report getReportById(Long id) {
        return reportRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Report Not Found"));
    }

    // Update Report
    public Report updateReport(Long id, Report updatedReport) {

        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Report Not Found"));

        report.setCategory(updatedReport.getCategory());
        report.setBudget(updatedReport.getBudget());
        report.setTotalExpense(updatedReport.getTotalExpense());

        // Recalculate remaining budget
        double remaining = updatedReport.getBudget() - updatedReport.getTotalExpense();
        report.setRemainingBudget(remaining);

        if (remaining >= 0) {
            report.setStatus("Under Budget");
        } else {
            report.setStatus("Over Budget");
        }

        return reportRepository.save(report);
    }

    // Delete Report
    public void deleteReport(Long id) {

        Report report = reportRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Report Not Found"));

        reportRepository.delete(report);
    }
}