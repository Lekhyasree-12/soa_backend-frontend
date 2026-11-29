package soa.dto;

import java.util.List;

public record PredictiveAnalysisResponse(
        int year,
        String algorithm,
        int observedMonthsCount,
        double annualBudget,
        double actualSpentToDate,
        double projectedRemainingSpend,
        double projectedYearEndSpend,
        double projectedVariance,
        double projectedUtilizationPercentage,
        double monthlyTrendSlope,
        double movingAverageMonthlySpend,
        String nextMonthName,
        double nextMonthPredictedSpend,
        String estimatedExhaustionMonth,
        String trendDirection,
        String riskLevel,
        String confidence,
        List<String> insights,
        List<PredictiveMonthlyPoint> monthlyForecast,
        List<CategoryPrediction> categoryPredictions
) {
}
