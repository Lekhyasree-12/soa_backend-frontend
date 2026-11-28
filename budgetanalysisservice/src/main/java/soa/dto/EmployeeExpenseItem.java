package soa.dto;

import java.time.LocalDate;

public record EmployeeExpenseItem(
        Long id,
        String title,
        double amount,
        String category,
        LocalDate expenseDate
) {
}
