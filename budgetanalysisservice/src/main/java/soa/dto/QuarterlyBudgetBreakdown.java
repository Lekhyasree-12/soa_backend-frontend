package soa.dto;

public record QuarterlyBudgetBreakdown(
        String quarter,
        double allocatedBudget,
        double actualSpent,
        double remainingBudget,
        double utilizationPercentage,
        long expenseCount,
        String status
) {
}
