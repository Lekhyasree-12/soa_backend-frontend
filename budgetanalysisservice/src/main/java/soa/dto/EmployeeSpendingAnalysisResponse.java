package soa.dto;

import java.util.List;

public record EmployeeSpendingAnalysisResponse(
        Integer year,
        double companyTotalSpent,
        double companyAnnualBudget,
        int activeEmployeeCount,
        int totalRegisteredUsers,
        double unassignedSpend,
        long unassignedExpenseCount,
        List<EmployeeExpenseItem> unassignedExpenses,
        List<EmployeeSpendingSummary> employees
) {
}
