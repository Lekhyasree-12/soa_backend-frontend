package soa.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import soa.entity.Report;
import soa.service.ReportService;

@RestController
@RequestMapping("/reports")
public class ReportController {

    @Autowired
    private ReportService reportService;

    // Generate Report
    @PostMapping("/generate")
    public Report generateReport(@RequestBody Report report) {
        return reportService.generateReport(report);
    }

    // Get All Reports
    @GetMapping("/all")
    public List<Report> getAllReports() {
        return reportService.getAllReports();
    }

    // Get Report By ID
    @GetMapping("/{id}")
    public Report getReportById(@PathVariable Long id) {
        return reportService.getReportById(id);
    }

    // Update Report
    @PutMapping("/update/{id}")
    public Report updateReport(@PathVariable Long id,
                               @RequestBody Report report) {
        return reportService.updateReport(id, report);
    }

    // Delete Report
    @DeleteMapping("/delete/{id}")
    public String deleteReport(@PathVariable Long id) {
        reportService.deleteReport(id);
        return "Report Deleted Successfully";
    }
}