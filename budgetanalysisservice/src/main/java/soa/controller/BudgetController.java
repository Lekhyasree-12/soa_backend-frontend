package soa.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import soa.dto.*;
import soa.entity.Budget;
import soa.service.BudgetAnalysisService;

import java.util.List;

@RestController
@RequestMapping("/budgets")
public class BudgetController {

    private final BudgetAnalysisService budgetAnalysisService;

    public BudgetController(BudgetAnalysisService budgetAnalysisService) {
        this.budgetAnalysisService = budgetAnalysisService;
    }

    // ================= BUDGET CRUD =================

    @PostMapping("/add")
    public ResponseEntity<Budget> addBudget(@Valid @RequestBody BudgetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(budgetAnalysisService.createBudget(request));
    }

    @PutMapping("/set")
    public Budget setBudget(@Valid @RequestBody BudgetRequest request) {
        return budgetAnalysisService.upsertBudget(request);
    }

    @GetMapping("/all")
    public List<Budget> getAllBudgets() {
        return budgetAnalysisService.getAllBudgets();
    }

    @GetMapping("/year/{year}")
    public List<Budget> getBudgetsByYear(@PathVariable int year) {
        return budgetAnalysisService.getBudgetsByYear(year);
    }

    @GetMapping("/{id}")
    public Budget getBudgetById(@PathVariable Long id) {
        return budgetAnalysisService.getBudgetById(id);
    }

    @PutMapping("/update/{id}")
    public Budget updateBudget(@PathVariable Long id,
                               @Valid @RequestBody BudgetRequest request) {
        return budgetAnalysisService.updateBudget(id, request);
    }

    @DeleteMapping("/delete/{id}")
    public String deleteBudget(@PathVariable Long id) {
        budgetAnalysisService.deleteBudget(id);
        return "Budget Deleted Successfully";
    }

    // ================= YEARLY & PERIOD ANALYSIS =================

    @GetMapping("/analysis/year/{year}")
    public YearlyBudgetAnalysisResponse getYearlyAnalysis(@PathVariable int year) {
        return budgetAnalysisService.getYearlyAnalysis(year);
    }

    @GetMapping("/analysis/year/{year}/month/{month}")
    public MonthlyBudgetAnalysisResponse getMonthlyAnalysis(@PathVariable int year,
                                                            @PathVariable int month) {
        return budgetAnalysisService.getMonthlyAnalysis(year, month);
    }

    @GetMapping("/analysis/year/{year}/categories")
    public List<CategoryBudgetAnalysis> getYearlyCategoryAnalysis(@PathVariable int year) {
        return budgetAnalysisService.getYearlyCategoryAnalysis(year);
    }

    @GetMapping("/analysis/compare")
    public YearComparisonResponse compareYears(@RequestParam int year,
                                               @RequestParam(required = false) Integer compareWith) {
        return budgetAnalysisService.compareYears(year, compareWith);
    }

    @GetMapping("/analysis/alerts/{year}")
    public List<BudgetAlertItem> getBudgetAlerts(@PathVariable int year) {
        return budgetAnalysisService.getBudgetAlerts(year);
    }

    @GetMapping("/analysis/years")
    public List<Integer> getAvailableYears() {
        return budgetAnalysisService.getAvailableYears();
    }

    @GetMapping("/analysis/employees")
    public EmployeeSpendingAnalysisResponse getEmployeeSpendingAnalysis(
            @RequestParam(required = false) Integer year) {
        return budgetAnalysisService.getEmployeeSpendingAnalysis(year);
    }

    @GetMapping("/analysis/predict/{year}")
    public PredictiveAnalysisResponse getPredictiveAnalysis(@PathVariable int year) {
        return budgetAnalysisService.getPredictiveAnalysis(year);
    }
}
