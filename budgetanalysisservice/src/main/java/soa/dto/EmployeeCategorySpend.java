package soa.dto;

public record EmployeeCategorySpend(
        String category,
        double totalSpent,
        double shareOfEmployeeSpendPercentage,
        long expenseCount
) {
}
