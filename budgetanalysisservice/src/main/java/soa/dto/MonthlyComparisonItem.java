package soa.dto;

public record MonthlyComparisonItem(
        int month,
        String monthName,
        double currentYearSpent,
        double previousYearSpent,
        double difference
) {
}
