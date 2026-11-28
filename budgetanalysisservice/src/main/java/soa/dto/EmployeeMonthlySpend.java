package soa.dto;

public record EmployeeMonthlySpend(
        int month,
        String monthName,
        double totalSpent,
        long expenseCount
) {
}
