package soa.dto;

public record BudgetAlertItem(
        int year,
        Integer month,
        String category,
        double allocatedBudget,
        double actualSpent,
        double utilizationPercentage,
        String severity,
        String message
) {
}
