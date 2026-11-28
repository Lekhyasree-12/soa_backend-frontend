package soa.dto;

import java.util.List;

public record MonthlyBudgetAnalysisResponse(
        int year,
        int month,
        String monthName,
        double monthlyBudget,
        String budgetSource,
        double totalSpent,
        double remainingBudget,
        double utilizationPercentage,
        String status,
        long totalExpenseCount,
        List<CategoryBudgetAnalysis> categoryBreakdown
) {
}
