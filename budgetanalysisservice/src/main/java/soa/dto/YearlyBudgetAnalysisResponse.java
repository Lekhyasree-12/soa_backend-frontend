package soa.dto;

import java.util.List;

public record YearlyBudgetAnalysisResponse(
        int year,
        double annualBudget,
        String budgetSource,
        double totalSpent,
        double remainingBudget,
        double utilizationPercentage,
        String status,
        long totalExpenseCount,
        double averageMonthlySpend,
        String highestSpendingMonth,
        double highestMonthlySpend,
        List<MonthlyBudgetBreakdown> monthlyBreakdown,
        List<QuarterlyBudgetBreakdown> quarterlyBreakdown,
        List<CategoryBudgetAnalysis> categoryBreakdown
) {
}
