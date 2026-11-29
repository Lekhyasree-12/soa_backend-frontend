package soa.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import soa.dto.*;
import soa.entity.Budget;
import soa.entity.ExpenseRecord;
import soa.entity.UserRecord;
import soa.repository.BudgetRepository;
import soa.repository.ExpenseRecordRepository;
import soa.repository.UserRecordRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BudgetAnalysisServiceTest {

    @Mock
    private BudgetRepository budgetRepository;

    @Mock
    private ExpenseRecordRepository expenseRecordRepository;

    @Mock
    private UserRecordRepository userRecordRepository;

    @InjectMocks
    private BudgetAnalysisService budgetAnalysisService;

    @Test
    void getYearlyAnalysisComputesTotalsMonthsQuartersAndCategories() {
        List<Budget> budgets = List.of(
                new Budget(1L, 2026, 0, "ALL", 120000.0, "Annual cap"),
                new Budget(2L, 2026, 0, "Travel", 20000.0, "Travel cap"),
                new Budget(3L, 2026, 0, "Software", 30000.0, "SaaS cap")
        );

        List<ExpenseRecord> expenses = List.of(
                new ExpenseRecord(10L, "Flight", 12000.0, "Travel", LocalDate.of(2026, 1, 15)),
                new ExpenseRecord(11L, "Hotel", 10000.0, "Travel", LocalDate.of(2026, 3, 10)),
                new ExpenseRecord(12L, "Cloud Suite", 25000.0, "Software", LocalDate.of(2026, 4, 5)),
                new ExpenseRecord(13L, "Team Offsite", 5000.0, "Events", LocalDate.of(2026, 4, 20))
        );

        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2026)).thenReturn(budgets);
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)))
                .thenReturn(expenses);

        YearlyBudgetAnalysisResponse analysis = budgetAnalysisService.getYearlyAnalysis(2026);

        assertEquals(2026, analysis.year());
        assertEquals(120000.0, analysis.annualBudget());
        assertEquals("ANNUAL_OVERALL", analysis.budgetSource());
        assertEquals(52000.0, analysis.totalSpent());
        assertEquals(68000.0, analysis.remainingBudget());
        assertEquals(43.33, analysis.utilizationPercentage());
        assertEquals("UNDER_BUDGET", analysis.status());
        assertEquals(4L, analysis.totalExpenseCount());
        assertEquals("APRIL", analysis.highestSpendingMonth());
        assertEquals(30000.0, analysis.highestMonthlySpend());

        assertEquals(12, analysis.monthlyBreakdown().size());
        MonthlyBudgetBreakdown jan = analysis.monthlyBreakdown().get(0);
        assertEquals(10000.0, jan.allocatedBudget());
        assertEquals(12000.0, jan.actualSpent());
        assertEquals("OVER_BUDGET", jan.status());

        MonthlyBudgetBreakdown apr = analysis.monthlyBreakdown().get(3);
        assertEquals(30000.0, apr.actualSpent());
        assertEquals(52000.0, apr.cumulativeSpent());

        assertEquals(4, analysis.quarterlyBreakdown().size());
        QuarterlyBudgetBreakdown q1 = analysis.quarterlyBreakdown().get(0);
        assertEquals("Q1", q1.quarter());
        assertEquals(30000.0, q1.allocatedBudget());
        assertEquals(22000.0, q1.actualSpent());

        assertEquals(3, analysis.categoryBreakdown().size());
        CategoryBudgetAnalysis software = analysis.categoryBreakdown().get(0);
        assertEquals("Software", software.category());
        assertEquals(83.33, software.utilizationPercentage());
        assertEquals("NEAR_LIMIT", software.status());

        CategoryBudgetAnalysis travel = analysis.categoryBreakdown().get(1);
        assertEquals("Travel", travel.category());
        assertEquals(110.0, travel.utilizationPercentage());
        assertEquals("OVER_BUDGET", travel.status());
    }

    @Test
    void createBudgetRejectsDuplicateScope() {
        BudgetRequest request = new BudgetRequest();
        request.setYear(2026);
        request.setMonth(0);
        request.setCategory("ALL");
        request.setAllocatedAmount(100000.0);

        when(budgetRepository.findByYearAndMonthAndCategoryIgnoreCase(2026, 0, "ALL"))
                .thenReturn(Optional.of(new Budget(1L, 2026, 0, "ALL", 90000.0, null)));

        assertThrows(IllegalStateException.class, () -> budgetAnalysisService.createBudget(request));
    }

    @Test
    void upsertBudgetUpdatesExistingRecord() {
        Budget existing = new Budget(5L, 2026, 0, "Travel", 15000.0, "Old");
        when(budgetRepository.findByYearAndMonthAndCategoryIgnoreCase(2026, 0, "Travel"))
                .thenReturn(Optional.of(existing));
        when(budgetRepository.save(any(Budget.class))).thenAnswer(inv -> inv.getArgument(0));

        BudgetRequest request = new BudgetRequest();
        request.setYear(2026);
        request.setMonth(0);
        request.setCategory("Travel");
        request.setAllocatedAmount(22000.0);
        request.setNotes("Revised");

        Budget saved = budgetAnalysisService.upsertBudget(request);

        assertEquals(5L, saved.getId());
        assertEquals(22000.0, saved.getAllocatedAmount());
        assertEquals("Revised", saved.getNotes());
    }

    @Test
    void compareYearsComputesDifferenceAndMonthlySeries() {
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2026))
                .thenReturn(List.of(new Budget(1L, 2026, 0, "ALL", 100000.0, null)));
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2025))
                .thenReturn(List.of(new Budget(2L, 2025, 0, "ALL", 80000.0, null)));

        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(1L, "Servers", 60000.0, "Infra", LocalDate.of(2026, 2, 1))
                ));
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(2L, "Servers", 40000.0, "Infra", LocalDate.of(2025, 2, 1))
                ));

        YearComparisonResponse comparison = budgetAnalysisService.compareYears(2026, null);

        assertEquals(2026, comparison.currentYear());
        assertEquals(2025, comparison.previousYear());
        assertEquals(20000.0, comparison.spendDifference());
        assertEquals(50.0, comparison.spendChangePercentage());
        assertEquals(25.0, comparison.budgetChangePercentage());
        assertEquals(12, comparison.monthlyComparison().size());
        assertEquals(20000.0, comparison.monthlyComparison().get(1).difference());
    }

    @Test
    void getBudgetAlertsReturnsSortedCriticalAndWarningItems() {
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2026))
                .thenReturn(List.of(
                        new Budget(1L, 2026, 0, "ALL", 100000.0, null),
                        new Budget(2L, 2026, 0, "Travel", 10000.0, null),
                        new Budget(3L, 2026, 0, "Marketing", 50000.0, null)
                ));
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(1L, "Flights", 12500.0, "Travel", LocalDate.of(2026, 5, 1)),
                        new ExpenseRecord(2L, "Ads", 42500.0, "Marketing", LocalDate.of(2026, 6, 1))
                ));

        List<BudgetAlertItem> alerts = budgetAnalysisService.getBudgetAlerts(2026);

        assertEquals(2, alerts.size());
        assertEquals("Travel", alerts.get(0).category());
        assertEquals("CRITICAL", alerts.get(0).severity());
        assertEquals("Marketing", alerts.get(1).category());
        assertEquals("WARNING", alerts.get(1).severity());
    }

    @Test
    void getEmployeeSpendingAnalysisRanksEmployeesAndComputesCompanyShare() {
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2026))
                .thenReturn(List.of(new Budget(1L, 2026, 0, "ALL", 100000.0, null)));
        when(userRecordRepository.findAll()).thenReturn(List.of(
                new UserRecord(1L, "alice", "alice@company.com", "EMPLOYEE"),
                new UserRecord(2L, "bob", "bob@company.com", "EMPLOYEE"),
                new UserRecord(3L, "admin1", "admin@company.com", "ADMIN")
        ));
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(1L, "Flights", 15000.0, "Travel", LocalDate.of(2026, 3, 1), "alice@company.com"),
                        new ExpenseRecord(2L, "Hotels", 5000.0, "Travel", LocalDate.of(2026, 3, 2), "alice@company.com"),
                        new ExpenseRecord(3L, "SaaS", 10000.0, "Software", LocalDate.of(2026, 4, 1), "bob@company.com"),
                        new ExpenseRecord(4L, "Legacy", 10000.0, "Office", LocalDate.of(2026, 1, 5), null)
                ));

        EmployeeSpendingAnalysisResponse response = budgetAnalysisService.getEmployeeSpendingAnalysis(2026);

        assertEquals(2026, response.year());
        assertEquals(40000.0, response.companyTotalSpent());
        assertEquals(100000.0, response.companyAnnualBudget());
        assertEquals(2, response.activeEmployeeCount());
        assertEquals(3, response.totalRegisteredUsers());
        assertEquals(10000.0, response.unassignedSpend());
        assertEquals(1L, response.unassignedExpenseCount());
        assertEquals(1, response.unassignedExpenses().size());

        EmployeeSpendingSummary first = response.employees().get(0);
        assertEquals("alice", first.username());
        assertEquals(20000.0, first.totalSpent());
        assertEquals(50.0, first.shareOfCompanySpendPercentage());
        assertEquals(20.0, first.shareOfAnnualBudgetPercentage());
        assertEquals("Travel", first.topCategory());
        assertEquals(12, first.monthlyBreakdown().size());
        assertEquals(20000.0, first.monthlyBreakdown().get(2).totalSpent());
        assertEquals(2, first.expenses().size());

        EmployeeSpendingSummary third = response.employees().get(2);
        assertEquals("admin1", third.username());
        assertEquals(0.0, third.totalSpent());
    }

    @Test
    void getPredictiveAnalysisProjectsIncreasingLinearTrendAndExhaustion() {
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(2025))
                .thenReturn(List.of(
                        new Budget(1L, 2025, 0, "ALL", 120000.0, null),
                        new Budget(2L, 2025, 0, "Travel", 50000.0, null)
                ));
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(2025, 1, 1), LocalDate.of(2025, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(1L, "M1", 5000.0, "Travel", LocalDate.of(2025, 1, 10)),
                        new ExpenseRecord(2L, "M2", 10000.0, "Travel", LocalDate.of(2025, 2, 10)),
                        new ExpenseRecord(3L, "M3", 15000.0, "Travel", LocalDate.of(2025, 3, 10))
                ));

        PredictiveAnalysisResponse prediction = budgetAnalysisService.getPredictiveAnalysis(2025);

        assertEquals(2025, prediction.year());
        assertEquals(12, prediction.observedMonthsCount());
        assertEquals(12, prediction.monthlyForecast().size());
        assertFalse(prediction.insights().isEmpty());
    }

    @Test
    void getPredictiveAnalysisForecastsFutureMonthsUsingLinearRegression() {
        int currentYear = java.time.Year.now().getValue() + 1;
        when(budgetRepository.findByYearOrderByMonthAscCategoryAsc(currentYear))
                .thenReturn(List.of(new Budget(1L, currentYear, 0, "ALL", 100000.0, null)));
        when(expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(currentYear, 1, 1), LocalDate.of(currentYear, 12, 31)))
                .thenReturn(List.of(
                        new ExpenseRecord(1L, "Jan", 10000.0, "Infra", LocalDate.of(currentYear, 1, 15)),
                        new ExpenseRecord(2L, "Feb", 12000.0, "Infra", LocalDate.of(currentYear, 2, 15)),
                        new ExpenseRecord(3L, "Mar", 14000.0, "Infra", LocalDate.of(currentYear, 3, 15))
                ));

        PredictiveAnalysisResponse prediction = budgetAnalysisService.getPredictiveAnalysis(currentYear);

        assertEquals(3, prediction.observedMonthsCount());
        assertEquals(2000.0, prediction.monthlyTrendSlope());
        assertEquals("INCREASING", prediction.trendDirection());
        assertEquals("APRIL", prediction.nextMonthName());
        assertEquals(16000.0, prediction.nextMonthPredictedSpend());
        assertEquals(12000.0, prediction.movingAverageMonthlySpend());
        assertEquals("HIGH_RISK", prediction.riskLevel());
        assertEquals("MEDIUM", prediction.confidence());
        assertNotNull(prediction.estimatedExhaustionMonth());
        assertTrue(prediction.monthlyForecast().get(3).forecasted());
        assertNull(prediction.monthlyForecast().get(3).actualSpent());
        assertEquals(16000.0, prediction.monthlyForecast().get(3).predictedSpent());
    }
}
