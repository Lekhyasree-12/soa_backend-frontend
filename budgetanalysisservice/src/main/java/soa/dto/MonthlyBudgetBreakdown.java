package soa.dto;

public record MonthlyBudgetBreakdown(
        int month,
        String monthName,
        double allocatedBudget,
        double actualSpent,
        double cumulativeSpent,
        double remainingBudget,
        double utilizationPercentage,
        long expenseCount,
        String status
) {
}
