package soa.dto;

public record CategoryPrediction(
        String category,
        double allocatedBudget,
        double actualSpentToDate,
        double projectedYearEndSpend,
        double projectedVariance,
        double projectedUtilizationPercentage,
        String trendDirection,
        String riskLevel
) {
}
