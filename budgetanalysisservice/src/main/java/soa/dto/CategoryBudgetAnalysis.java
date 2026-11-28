package soa.dto;

public record CategoryBudgetAnalysis(
        String category,
        double allocatedBudget,
        double actualSpent,
        double remainingBudget,
        double utilizationPercentage,
        double shareOfTotalSpendPercentage,
        long expenseCount,
        String status
) {
}
