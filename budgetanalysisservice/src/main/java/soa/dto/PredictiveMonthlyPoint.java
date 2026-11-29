package soa.dto;

public record PredictiveMonthlyPoint(
        int month,
        String monthName,
        Double actualSpent,
        double predictedSpent,
        double cumulativeProjected,
        boolean forecasted
) {
}
