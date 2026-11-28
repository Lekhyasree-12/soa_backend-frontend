package soa.dto;

import java.util.List;

public record EmployeeSpendingSummary(
        Long userId,
        String username,
        String email,
        String role,
        double totalSpent,
        double shareOfCompanySpendPercentage,
        double shareOfAnnualBudgetPercentage,
        long expenseCount,
        double averageExpense,
        String topCategory,
        double topCategorySpend,
        List<EmployeeCategorySpend> categoryBreakdown,
        List<EmployeeMonthlySpend> monthlyBreakdown,
        List<EmployeeExpenseItem> expenses
) {
}
