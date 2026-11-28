package soa.dto;

import java.util.List;

public record YearComparisonResponse(
        int currentYear,
        int previousYear,
        double currentYearBudget,
        double previousYearBudget,
        double currentYearSpent,
        double previousYearSpent,
        double spendDifference,
        double spendChangePercentage,
        double budgetDifference,
        double budgetChangePercentage,
        List<MonthlyComparisonItem> monthlyComparison
) {
}
