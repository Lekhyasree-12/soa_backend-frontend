package soa.service;

import org.springframework.stereotype.Service;
import soa.dto.*;
import soa.entity.Budget;
import soa.entity.ExpenseRecord;
import soa.entity.UserRecord;
import soa.repository.BudgetRepository;
import soa.repository.ExpenseRecordRepository;
import soa.repository.UserRecordRepository;

import java.time.LocalDate;
import java.time.Month;
import java.time.Year;
import java.util.*;

@Service
public class BudgetAnalysisService {

    private static final double NEAR_LIMIT_THRESHOLD_PERCENT = 80.0;

    private final BudgetRepository budgetRepository;
    private final ExpenseRecordRepository expenseRecordRepository;
    private final UserRecordRepository userRecordRepository;

    public BudgetAnalysisService(BudgetRepository budgetRepository,
                                 ExpenseRecordRepository expenseRecordRepository,
                                 UserRecordRepository userRecordRepository) {
        this.budgetRepository = budgetRepository;
        this.expenseRecordRepository = expenseRecordRepository;
        this.userRecordRepository = userRecordRepository;
    }

    // ================= BUDGET CRUD =================

    public Budget createBudget(BudgetRequest request) {
        int month = normalizeMonth(request.getMonth());
        String category = normalizeCategory(request.getCategory());

        budgetRepository.findByYearAndMonthAndCategoryIgnoreCase(request.getYear(), month, category)
                .ifPresent(existing -> {
                    throw new IllegalStateException(
                            "Budget already exists for year " + request.getYear()
                                    + ", month " + month + ", category '" + category
                                    + "'. Use update or set endpoint instead.");
                });

        Budget budget = new Budget();
        budget.setYear(request.getYear());
        budget.setMonth(month);
        budget.setCategory(category);
        budget.setAllocatedAmount(round2(request.getAllocatedAmount()));
        budget.setNotes(request.getNotes());
        return budgetRepository.save(budget);
    }

    public Budget upsertBudget(BudgetRequest request) {
        int month = normalizeMonth(request.getMonth());
        String category = normalizeCategory(request.getCategory());

        Budget budget = budgetRepository
                .findByYearAndMonthAndCategoryIgnoreCase(request.getYear(), month, category)
                .orElseGet(Budget::new);

        budget.setYear(request.getYear());
        budget.setMonth(month);
        budget.setCategory(category);
        budget.setAllocatedAmount(round2(request.getAllocatedAmount()));
        budget.setNotes(request.getNotes());
        return budgetRepository.save(budget);
    }

    public List<Budget> getAllBudgets() {
        return budgetRepository.findAll();
    }

    public List<Budget> getBudgetsByYear(int year) {
        validateYear(year);
        return budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
    }

    public Budget getBudgetById(Long id) {
        return budgetRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Budget not found with id: " + id));
    }

    public Budget updateBudget(Long id, BudgetRequest request) {
        Budget existing = getBudgetById(id);
        int month = normalizeMonth(request.getMonth());
        String category = normalizeCategory(request.getCategory());

        budgetRepository.findByYearAndMonthAndCategoryIgnoreCase(request.getYear(), month, category)
                .ifPresent(conflict -> {
                    if (!conflict.getId().equals(id)) {
                        throw new IllegalStateException(
                                "Another budget already exists for year " + request.getYear()
                                        + ", month " + month + ", category '" + category + "'.");
                    }
                });

        existing.setYear(request.getYear());
        existing.setMonth(month);
        existing.setCategory(category);
        existing.setAllocatedAmount(round2(request.getAllocatedAmount()));
        existing.setNotes(request.getNotes());
        return budgetRepository.save(existing);
    }

    public void deleteBudget(Long id) {
        Budget existing = getBudgetById(id);
        budgetRepository.delete(existing);
    }

    // ================= BUDGET ANALYSIS =================

    public YearlyBudgetAnalysisResponse getYearlyAnalysis(int year) {
        validateYear(year);

        List<Budget> yearBudgets = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
        List<ExpenseRecord> yearExpenses = findExpensesForYear(year);

        ResolvedBudget annualResolved = resolveAnnualBudget(yearBudgets);
        double annualBudget = round2(annualResolved.amount());

        double totalSpent = round2(yearExpenses.stream()
                .mapToDouble(this::safeAmount)
                .sum());
        long totalExpenseCount = yearExpenses.size();
        double remainingBudget = round2(annualBudget - totalSpent);
        double utilization = calculateUtilization(annualBudget, totalSpent);
        String status = determineStatus(annualBudget, totalSpent);
        double averageMonthlySpend = round2(totalSpent / 12.0);

        List<MonthlyBudgetBreakdown> monthlyBreakdown =
                buildMonthlyBreakdown(yearBudgets, yearExpenses, annualBudget);

        MonthlyBudgetBreakdown peakMonth = monthlyBreakdown.stream()
                .max(Comparator.comparingDouble(MonthlyBudgetBreakdown::actualSpent))
                .orElse(null);

        String highestSpendingMonth = (peakMonth != null && peakMonth.actualSpent() > 0)
                ? peakMonth.monthName()
                : null;
        double highestMonthlySpend = (peakMonth != null && peakMonth.actualSpent() > 0)
                ? peakMonth.actualSpent()
                : 0.0;

        List<QuarterlyBudgetBreakdown> quarterlyBreakdown = buildQuarterlyBreakdown(monthlyBreakdown);
        List<CategoryBudgetAnalysis> categoryBreakdown =
                buildYearlyCategoryBreakdown(yearBudgets, yearExpenses, totalSpent);

        return new YearlyBudgetAnalysisResponse(
                year,
                annualBudget,
                annualResolved.source(),
                totalSpent,
                remainingBudget,
                utilization,
                status,
                totalExpenseCount,
                averageMonthlySpend,
                highestSpendingMonth,
                highestMonthlySpend,
                monthlyBreakdown,
                quarterlyBreakdown,
                categoryBreakdown
        );
    }

    public MonthlyBudgetAnalysisResponse getMonthlyAnalysis(int year, int month) {
        validateYear(year);
        if (month < 1 || month > 12) {
            throw new IllegalArgumentException("Month must be between 1 and 12");
        }

        List<Budget> yearBudgets = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
        ResolvedBudget annualResolved = resolveAnnualBudget(yearBudgets);
        ResolvedBudget monthlyResolved = resolveMonthlyBudget(yearBudgets, month, annualResolved.amount());

        LocalDate start = LocalDate.of(year, month, 1);
        LocalDate end = start.withDayOfMonth(start.lengthOfMonth());
        List<ExpenseRecord> monthExpenses = expenseRecordRepository.findByExpenseDateBetween(start, end);

        double monthlyBudget = round2(monthlyResolved.amount());
        double totalSpent = round2(monthExpenses.stream().mapToDouble(this::safeAmount).sum());
        double remainingBudget = round2(monthlyBudget - totalSpent);
        double utilization = calculateUtilization(monthlyBudget, totalSpent);
        String status = determineStatus(monthlyBudget, totalSpent);

        List<CategoryBudgetAnalysis> categoryBreakdown =
                buildMonthlyCategoryBreakdown(yearBudgets, month, monthExpenses, totalSpent);

        return new MonthlyBudgetAnalysisResponse(
                year,
                month,
                Month.of(month).name(),
                monthlyBudget,
                monthlyResolved.source(),
                totalSpent,
                remainingBudget,
                utilization,
                status,
                monthExpenses.size(),
                categoryBreakdown
        );
    }

    public List<CategoryBudgetAnalysis> getYearlyCategoryAnalysis(int year) {
        validateYear(year);
        List<Budget> yearBudgets = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
        List<ExpenseRecord> yearExpenses = findExpensesForYear(year);
        double totalSpent = round2(yearExpenses.stream().mapToDouble(this::safeAmount).sum());
        return buildYearlyCategoryBreakdown(yearBudgets, yearExpenses, totalSpent);
    }

    public YearComparisonResponse compareYears(int currentYear, Integer compareWithYear) {
        validateYear(currentYear);
        int previousYear = (compareWithYear != null) ? compareWithYear : currentYear - 1;
        validateYear(previousYear);

        YearlyBudgetAnalysisResponse current = getYearlyAnalysis(currentYear);
        YearlyBudgetAnalysisResponse previous = getYearlyAnalysis(previousYear);

        double spendDiff = round2(current.totalSpent() - previous.totalSpent());
        double spendChangePct = calculateChangePercentage(previous.totalSpent(), current.totalSpent());
        double budgetDiff = round2(current.annualBudget() - previous.annualBudget());
        double budgetChangePct = calculateChangePercentage(previous.annualBudget(), current.annualBudget());

        List<MonthlyComparisonItem> monthlyComparison = new ArrayList<>(12);
        for (int i = 0; i < 12; i++) {
            MonthlyBudgetBreakdown currM = current.monthlyBreakdown().get(i);
            MonthlyBudgetBreakdown prevM = previous.monthlyBreakdown().get(i);
            monthlyComparison.add(new MonthlyComparisonItem(
                    currM.month(),
                    currM.monthName(),
                    currM.actualSpent(),
                    prevM.actualSpent(),
                    round2(currM.actualSpent() - prevM.actualSpent())
            ));
        }

        return new YearComparisonResponse(
                currentYear,
                previousYear,
                current.annualBudget(),
                previous.annualBudget(),
                current.totalSpent(),
                previous.totalSpent(),
                spendDiff,
                spendChangePct,
                budgetDiff,
                budgetChangePct,
                monthlyComparison
        );
    }

    public List<BudgetAlertItem> getBudgetAlerts(int year) {
        validateYear(year);
        YearlyBudgetAnalysisResponse yearly = getYearlyAnalysis(year);
        List<BudgetAlertItem> alerts = new ArrayList<>();

        if (yearly.annualBudget() > 0 && yearly.utilizationPercentage() >= NEAR_LIMIT_THRESHOLD_PERCENT) {
            alerts.add(createAlert(
                    year,
                    null,
                    Budget.ALL_CATEGORIES,
                    yearly.annualBudget(),
                    yearly.totalSpent(),
                    yearly.utilizationPercentage(),
                    "Annual overall budget"
            ));
        }

        for (CategoryBudgetAnalysis cat : yearly.categoryBreakdown()) {
            if (cat.allocatedBudget() > 0 && cat.utilizationPercentage() >= NEAR_LIMIT_THRESHOLD_PERCENT) {
                alerts.add(createAlert(
                        year,
                        null,
                        cat.category(),
                        cat.allocatedBudget(),
                        cat.actualSpent(),
                        cat.utilizationPercentage(),
                        "Category '" + cat.category() + "' annual budget"
                ));
            }
        }

        List<Budget> explicitMonthlyOverall = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year).stream()
                .filter(b -> b.getMonth() != null && b.getMonth() > 0 && isAllCategory(b.getCategory()))
                .toList();

        Map<Integer, MonthlyBudgetBreakdown> monthlyMap = new HashMap<>();
        for (MonthlyBudgetBreakdown mb : yearly.monthlyBreakdown()) {
            monthlyMap.put(mb.month(), mb);
        }

        for (Budget b : explicitMonthlyOverall) {
            MonthlyBudgetBreakdown mb = monthlyMap.get(b.getMonth());
            if (mb != null && mb.allocatedBudget() > 0
                    && mb.utilizationPercentage() >= NEAR_LIMIT_THRESHOLD_PERCENT) {
                alerts.add(createAlert(
                        year,
                        mb.month(),
                        Budget.ALL_CATEGORIES,
                        mb.allocatedBudget(),
                        mb.actualSpent(),
                        mb.utilizationPercentage(),
                        mb.monthName() + " monthly budget"
                ));
            }
        }

        alerts.sort(Comparator.comparingDouble(BudgetAlertItem::utilizationPercentage).reversed());
        return alerts;
    }

    public List<Integer> getAvailableYears() {
        Set<Integer> years = new TreeSet<>(Comparator.reverseOrder());
        years.add(Year.now().getValue());
        years.addAll(budgetRepository.findDistinctBudgetYears());
        years.addAll(expenseRecordRepository.findDistinctExpenseYears());
        return new ArrayList<>(years);
    }

    public EmployeeSpendingAnalysisResponse getEmployeeSpendingAnalysis(Integer year) {
        List<ExpenseRecord> expenses;
        double companyAnnualBudget = 0.0;

        if (year != null) {
            validateYear(year);
            expenses = findExpensesForYear(year);
            List<Budget> yearBudgets = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
            companyAnnualBudget = round2(resolveAnnualBudget(yearBudgets).amount());
        } else {
            expenses = expenseRecordRepository.findAll();
        }

        List<UserRecord> users = userRecordRepository.findAll();
        Map<String, UserRecord> usersByEmail = new LinkedHashMap<>();
        for (UserRecord u : users) {
            if (u.getEmail() != null && !u.getEmail().isBlank()) {
                usersByEmail.putIfAbsent(u.getEmail().trim().toLowerCase(Locale.ROOT), u);
            }
        }

        Map<String, List<ExpenseRecord>> expensesByEmail = new LinkedHashMap<>();
        List<ExpenseRecord> unassignedExpenses = new ArrayList<>();
        double companyTotalSpent = 0.0;

        for (ExpenseRecord exp : expenses) {
            companyTotalSpent += safeAmount(exp);
            String email = exp.getEmployeeEmail();
            if (email == null || email.isBlank()) {
                unassignedExpenses.add(exp);
            } else {
                String key = email.trim().toLowerCase(Locale.ROOT);
                expensesByEmail.computeIfAbsent(key, k -> new ArrayList<>()).add(exp);
            }
        }
        companyTotalSpent = round2(companyTotalSpent);

        Set<String> allEmployeeKeys = new LinkedHashSet<>();
        allEmployeeKeys.addAll(usersByEmail.keySet());
        allEmployeeKeys.addAll(expensesByEmail.keySet());

        List<EmployeeSpendingSummary> summaries = new ArrayList<>();
        int activeEmployeeCount = 0;

        for (String key : allEmployeeKeys) {
            UserRecord user = usersByEmail.get(key);
            List<ExpenseRecord> empExpenses = expensesByEmail.getOrDefault(key, List.of());

            double empSpent = round2(empExpenses.stream().mapToDouble(this::safeAmount).sum());
            long empCount = empExpenses.size();
            if (empCount > 0) {
                activeEmployeeCount++;
            }

            List<EmployeeCategorySpend> catBreakdown = buildEmployeeCategoryBreakdown(empExpenses, empSpent);
            List<EmployeeMonthlySpend> monthlyBreakdown = buildEmployeeMonthlyBreakdown(empExpenses);
            List<EmployeeExpenseItem> expenseItems = toEmployeeExpenseItems(empExpenses);
            String topCat = catBreakdown.isEmpty() ? null : catBreakdown.get(0).category();
            double topCatSpend = catBreakdown.isEmpty() ? 0.0 : catBreakdown.get(0).totalSpent();

            String displayEmail = user != null && user.getEmail() != null
                    ? user.getEmail()
                    : empExpenses.get(0).getEmployeeEmail().trim();
            String displayName = (user != null && user.getUsername() != null && !user.getUsername().isBlank())
                    ? user.getUsername()
                    : displayEmail.contains("@") ? displayEmail.substring(0, displayEmail.indexOf('@')) : displayEmail;
            String role = (user != null && user.getRole() != null && !user.getRole().isBlank())
                    ? user.getRole().toUpperCase(Locale.ROOT)
                    : "EMPLOYEE";

            double shareCompany = companyTotalSpent > 0
                    ? round2((empSpent / companyTotalSpent) * 100.0)
                    : 0.0;
            double shareBudget = companyAnnualBudget > 0
                    ? round2((empSpent / companyAnnualBudget) * 100.0)
                    : 0.0;
            double avgExpense = empCount > 0 ? round2(empSpent / empCount) : 0.0;

            summaries.add(new EmployeeSpendingSummary(
                    user != null ? user.getId() : null,
                    displayName,
                    displayEmail,
                    role,
                    empSpent,
                    shareCompany,
                    shareBudget,
                    empCount,
                    avgExpense,
                    topCat,
                    topCatSpend,
                    catBreakdown,
                    monthlyBreakdown,
                    expenseItems
            ));
        }

        summaries.sort(Comparator.comparingDouble(EmployeeSpendingSummary::totalSpent).reversed()
                .thenComparing(EmployeeSpendingSummary::username, String.CASE_INSENSITIVE_ORDER));

        double unassignedSpend = round2(unassignedExpenses.stream().mapToDouble(this::safeAmount).sum());

        return new EmployeeSpendingAnalysisResponse(
                year,
                companyTotalSpent,
                companyAnnualBudget,
                activeEmployeeCount,
                users.size(),
                unassignedSpend,
                unassignedExpenses.size(),
                toEmployeeExpenseItems(unassignedExpenses),
                summaries
        );
    }

    public PredictiveAnalysisResponse getPredictiveAnalysis(int year) {
        validateYear(year);

        List<Budget> yearBudgets = budgetRepository.findByYearOrderByMonthAscCategoryAsc(year);
        List<ExpenseRecord> yearExpenses = findExpensesForYear(year);
        double annualBudget = round2(resolveAnnualBudget(yearBudgets).amount());

        Map<Integer, Double> spendByMonth = new HashMap<>();
        int lastActiveMonth = 0;
        for (ExpenseRecord exp : yearExpenses) {
            if (exp.getExpenseDate() == null) {
                continue;
            }
            int m = exp.getExpenseDate().getMonthValue();
            spendByMonth.merge(m, safeAmount(exp), Double::sum);
            if (m > lastActiveMonth) {
                lastActiveMonth = m;
            }
        }

        int currentYear = Year.now().getValue();
        int currentMonth = LocalDate.now().getMonthValue();
        int observedCutoff;
        if (lastActiveMonth == 0) {
            observedCutoff = 0;
        } else if (year < currentYear) {
            observedCutoff = 12;
        } else if (year > currentYear) {
            observedCutoff = lastActiveMonth;
        } else {
            observedCutoff = Math.max(lastActiveMonth, currentMonth);
        }

        List<Double> observedValues = new ArrayList<>();
        for (int m = 1; m <= observedCutoff; m++) {
            observedValues.add(round2(spendByMonth.getOrDefault(m, 0.0)));
        }

        LinearTrend trend = fitLinearTrend(observedValues);
        double movingAvg = calculateMovingAverage(observedValues, 3);
        double actualToDate = round2(observedValues.stream().mapToDouble(Double::doubleValue).sum());

        List<PredictiveMonthlyPoint> monthlyForecast = new ArrayList<>(12);
        double cumulative = 0.0;
        double projectedRemaining = 0.0;
        String exhaustionMonth = null;

        for (int m = 1; m <= 12; m++) {
            boolean forecasted = m > observedCutoff;
            Double actual = forecasted ? null : round2(spendByMonth.getOrDefault(m, 0.0));
            double predicted = observedCutoff == 0 ? 0.0 : trend.predict(m);

            double monthContribution = forecasted ? predicted : actual;
            if (forecasted) {
                projectedRemaining += predicted;
            }
            cumulative = round2(cumulative + monthContribution);

            if (annualBudget > 0 && exhaustionMonth == null && cumulative >= annualBudget) {
                exhaustionMonth = Month.of(m).name();
            }

            monthlyForecast.add(new PredictiveMonthlyPoint(
                    m,
                    Month.of(m).name(),
                    actual,
                    predicted,
                    cumulative,
                    forecasted
            ));
        }

        projectedRemaining = round2(projectedRemaining);
        double projectedYearEnd = round2(actualToDate + projectedRemaining);
        double projectedVariance = round2(annualBudget - projectedYearEnd);
        double projectedUtilization = calculateUtilization(annualBudget, projectedYearEnd);

        String nextMonthName = observedCutoff < 12
                ? Month.of(observedCutoff + 1).name()
                : Month.DECEMBER.name();
        double nextMonthPredicted = observedCutoff == 0
                ? 0.0
                : (observedCutoff < 12 ? trend.predict(observedCutoff + 1) : trend.predict(12));

        String trendDirection = classifyTrendDirection(trend.slope(), trend.meanY(), observedCutoff);
        String riskLevel = classifyRisk(annualBudget, projectedYearEnd, projectedUtilization);
        String confidence = classifyConfidence(observedCutoff, yearExpenses.size());

        List<CategoryPrediction> categoryPredictions = buildCategoryPredictions(
                yearBudgets, yearExpenses, observedCutoff);

        List<String> insights = buildPredictionInsights(
                year, annualBudget, actualToDate, projectedYearEnd, projectedVariance,
                trend.slope(), trendDirection, exhaustionMonth, observedCutoff, categoryPredictions);

        return new PredictiveAnalysisResponse(
                year,
                "Simple Linear Regression (OLS) + 3-Month Moving Average",
                observedCutoff,
                annualBudget,
                actualToDate,
                projectedRemaining,
                projectedYearEnd,
                projectedVariance,
                projectedUtilization,
                round2(trend.slope()),
                movingAvg,
                nextMonthName,
                nextMonthPredicted,
                exhaustionMonth,
                trendDirection,
                riskLevel,
                confidence,
                insights,
                monthlyForecast,
                categoryPredictions
        );
    }

    private LinearTrend fitLinearTrend(List<Double> observedValues) {
        int n = observedValues.size();
        if (n == 0) {
            return new LinearTrend(0.0, 0.0, 0.0);
        }
        double sumY = 0.0;
        for (double v : observedValues) {
            sumY += v;
        }
        double meanY = sumY / n;
        if (n == 1) {
            return new LinearTrend(meanY, 0.0, meanY);
        }

        double meanX = (n + 1) / 2.0;
        double numerator = 0.0;
        double denominator = 0.0;
        for (int i = 0; i < n; i++) {
            double x = i + 1;
            double dx = x - meanX;
            double dy = observedValues.get(i) - meanY;
            numerator += dx * dy;
            denominator += dx * dx;
        }
        double slope = denominator > 0 ? numerator / denominator : 0.0;
        double intercept = meanY - slope * meanX;
        return new LinearTrend(intercept, slope, meanY);
    }

    private double calculateMovingAverage(List<Double> values, int window) {
        if (values.isEmpty()) {
            return 0.0;
        }
        int start = Math.max(0, values.size() - window);
        double sum = 0.0;
        for (int i = start; i < values.size(); i++) {
            sum += values.get(i);
        }
        return round2(sum / (values.size() - start));
    }

    private List<CategoryPrediction> buildCategoryPredictions(List<Budget> yearBudgets,
                                                               List<ExpenseRecord> yearExpenses,
                                                               int observedCutoff) {
        Map<String, Double> budgetsByCategory = sumCategoryBudgetsForYear(yearBudgets);
        Map<String, String> canonicalNames = new LinkedHashMap<>();
        Map<String, Double> budgetMap = new HashMap<>();
        Map<String, Map<Integer, Double>> categoryMonthlySpend = new HashMap<>();

        for (Map.Entry<String, Double> entry : budgetsByCategory.entrySet()) {
            String key = entry.getKey().toLowerCase(Locale.ROOT);
            canonicalNames.putIfAbsent(key, entry.getKey());
            budgetMap.put(key, entry.getValue());
        }

        for (ExpenseRecord exp : yearExpenses) {
            String display = normalizeExpenseCategory(exp.getCategory());
            String key = display.toLowerCase(Locale.ROOT);
            canonicalNames.putIfAbsent(key, display);
            if (exp.getExpenseDate() != null) {
                int m = exp.getExpenseDate().getMonthValue();
                categoryMonthlySpend
                        .computeIfAbsent(key, k -> new HashMap<>())
                        .merge(m, safeAmount(exp), Double::sum);
            }
        }

        List<CategoryPrediction> list = new ArrayList<>();
        for (Map.Entry<String, String> entry : canonicalNames.entrySet()) {
            String key = entry.getKey();
            double allocated = round2(budgetMap.getOrDefault(key, 0.0));
            Map<Integer, Double> monthlyMap = categoryMonthlySpend.getOrDefault(key, Map.of());

            List<Double> observed = new ArrayList<>();
            for (int m = 1; m <= observedCutoff; m++) {
                observed.add(round2(monthlyMap.getOrDefault(m, 0.0)));
            }
            double actualToDate = round2(observed.stream().mapToDouble(Double::doubleValue).sum());
            LinearTrend trend = fitLinearTrend(observed);

            double projectedRemaining = 0.0;
            if (observedCutoff > 0) {
                for (int m = observedCutoff + 1; m <= 12; m++) {
                    projectedRemaining += trend.predict(m);
                }
            }
            double projectedYearEnd = round2(actualToDate + projectedRemaining);
            double variance = round2(allocated - projectedYearEnd);
            double utilization = calculateUtilization(allocated, projectedYearEnd);
            String direction = classifyTrendDirection(trend.slope(), trend.meanY(), observedCutoff);
            String risk = classifyRisk(allocated, projectedYearEnd, utilization);

            list.add(new CategoryPrediction(
                    entry.getValue(),
                    allocated,
                    actualToDate,
                    projectedYearEnd,
                    variance,
                    utilization,
                    direction,
                    risk
            ));
        }

        list.sort(Comparator.comparingDouble(CategoryPrediction::projectedYearEndSpend).reversed()
                .thenComparing(CategoryPrediction::category));
        return list;
    }

    private String classifyTrendDirection(double slope, double meanY, int observedMonths) {
        if (observedMonths < 2 || meanY <= 0) {
            return "STABLE";
        }
        double threshold = Math.max(1.0, meanY * 0.05);
        if (slope > threshold) {
            return "INCREASING";
        }
        if (slope < -threshold) {
            return "DECREASING";
        }
        return "STABLE";
    }

    private String classifyRisk(double budget, double projectedSpend, double projectedUtilization) {
        if (budget <= 0) {
            return "NOT_SET";
        }
        if (projectedSpend > budget) {
            return "HIGH_RISK";
        }
        if (projectedUtilization >= NEAR_LIMIT_THRESHOLD_PERCENT) {
            return "MODERATE_RISK";
        }
        return "ON_TRACK";
    }

    private String classifyConfidence(int observedMonths, int expenseCount) {
        if (observedMonths >= 6 && expenseCount >= 10) {
            return "HIGH";
        }
        if (observedMonths >= 3 && expenseCount >= 3) {
            return "MEDIUM";
        }
        return "LOW";
    }

    private List<String> buildPredictionInsights(int year,
                                                   double annualBudget,
                                                   double actualToDate,
                                                   double projectedYearEnd,
                                                   double projectedVariance,
                                                   double slope,
                                                   String trendDirection,
                                                   String exhaustionMonth,
                                                   int observedCutoff,
                                                   List<CategoryPrediction> categoryPredictions) {
        List<String> insights = new ArrayList<>();
        if (observedCutoff == 0) {
            insights.add("No expenses recorded in " + year + " yet. Add expenses to generate a spending forecast.");
            return insights;
        }

        if ("INCREASING".equals(trendDirection)) {
            insights.add("Monthly spending is trending upward by ~" + round2(slope) + " per month.");
        } else if ("DECREASING".equals(trendDirection)) {
            insights.add("Monthly spending is trending downward by ~" + round2(Math.abs(slope)) + " per month.");
        } else {
            insights.add("Monthly spending pace is relatively stable across observed months.");
        }

        if (annualBudget > 0) {
            if (projectedVariance < 0) {
                insights.add("At current pace, FY " + year + " spending is projected to exceed the annual budget by "
                        + round2(Math.abs(projectedVariance)) + " (reaching " + projectedYearEnd + ").");
            } else {
                insights.add("At current pace, FY " + year + " spending is projected to stay under budget with "
                        + projectedVariance + " remaining.");
            }
            if (exhaustionMonth != null) {
                insights.add("Estimated budget exhaustion point: " + exhaustionMonth + " " + year + ".");
            }
        } else {
            insights.add("No annual budget set for " + year + "; projected year-end spend is " + projectedYearEnd
                    + " (spent " + actualToDate + " so far).");
        }

        categoryPredictions.stream()
                .filter(c -> "HIGH_RISK".equals(c.riskLevel()))
                .findFirst()
                .ifPresent(c -> insights.add("Highest overrun risk category: '" + c.category()
                        + "' (projected " + c.projectedYearEndSpend() + " vs budget " + c.allocatedBudget() + ")."));

        return insights;
    }

    private record LinearTrend(double intercept, double slope, double meanY) {
        double predict(int month) {
            double raw = intercept + slope * month;
            return Math.max(0.0, Math.round(raw * 100.0) / 100.0);
        }
    }

    private List<EmployeeMonthlySpend> buildEmployeeMonthlyBreakdown(List<ExpenseRecord> empExpenses) {
        Map<Integer, Double> spendByMonth = new HashMap<>();
        Map<Integer, Long> countByMonth = new HashMap<>();
        for (ExpenseRecord exp : empExpenses) {
            if (exp.getExpenseDate() == null) {
                continue;
            }
            int m = exp.getExpenseDate().getMonthValue();
            spendByMonth.merge(m, safeAmount(exp), Double::sum);
            countByMonth.merge(m, 1L, Long::sum);
        }

        List<EmployeeMonthlySpend> months = new ArrayList<>(12);
        for (int m = 1; m <= 12; m++) {
            months.add(new EmployeeMonthlySpend(
                    m,
                    Month.of(m).name(),
                    round2(spendByMonth.getOrDefault(m, 0.0)),
                    countByMonth.getOrDefault(m, 0L)
            ));
        }
        return months;
    }

    private List<EmployeeExpenseItem> toEmployeeExpenseItems(List<ExpenseRecord> records) {
        return records.stream()
                .sorted(Comparator.comparing(
                        ExpenseRecord::getExpenseDate,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(e -> new EmployeeExpenseItem(
                        e.getId(),
                        e.getTitle(),
                        round2(safeAmount(e)),
                        normalizeExpenseCategory(e.getCategory()),
                        e.getExpenseDate()
                ))
                .toList();
    }

    private List<EmployeeCategorySpend> buildEmployeeCategoryBreakdown(List<ExpenseRecord> empExpenses,
                                                                       double empTotal) {
        if (empExpenses.isEmpty()) {
            return List.of();
        }
        Map<String, String> canonical = new LinkedHashMap<>();
        Map<String, Double> spendMap = new HashMap<>();
        Map<String, Long> countMap = new HashMap<>();

        for (ExpenseRecord exp : empExpenses) {
            String display = normalizeExpenseCategory(exp.getCategory());
            String key = display.toLowerCase(Locale.ROOT);
            canonical.putIfAbsent(key, display);
            spendMap.merge(key, safeAmount(exp), Double::sum);
            countMap.merge(key, 1L, Long::sum);
        }

        List<EmployeeCategorySpend> list = new ArrayList<>();
        for (Map.Entry<String, String> entry : canonical.entrySet()) {
            String key = entry.getKey();
            double spent = round2(spendMap.getOrDefault(key, 0.0));
            long count = countMap.getOrDefault(key, 0L);
            double share = empTotal > 0 ? round2((spent / empTotal) * 100.0) : 0.0;
            list.add(new EmployeeCategorySpend(entry.getValue(), spent, share, count));
        }
        list.sort(Comparator.comparingDouble(EmployeeCategorySpend::totalSpent).reversed()
                .thenComparing(EmployeeCategorySpend::category));
        return list;
    }

    // ================= INTERNAL HELPERS =================

    private List<ExpenseRecord> findExpensesForYear(int year) {
        return expenseRecordRepository.findByExpenseDateBetween(
                LocalDate.of(year, 1, 1),
                LocalDate.of(year, 12, 31)
        );
    }

    private ResolvedBudget resolveAnnualBudget(List<Budget> yearBudgets) {
        Optional<Budget> overallAnnual = yearBudgets.stream()
                .filter(b -> b.getMonth() == Budget.ANNUAL_MONTH && isAllCategory(b.getCategory()))
                .findFirst();
        if (overallAnnual.isPresent()) {
            return new ResolvedBudget(overallAnnual.get().getAllocatedAmount(), "ANNUAL_OVERALL");
        }

        double monthlyOverallSum = yearBudgets.stream()
                .filter(b -> b.getMonth() >= 1 && b.getMonth() <= 12 && isAllCategory(b.getCategory()))
                .mapToDouble(Budget::getAllocatedAmount)
                .sum();
        if (monthlyOverallSum > 0) {
            return new ResolvedBudget(monthlyOverallSum, "MONTHLY_SUM");
        }

        double categorySum = sumCategoryBudgetsForYear(yearBudgets).values().stream()
                .mapToDouble(Double::doubleValue)
                .sum();
        if (categorySum > 0) {
            return new ResolvedBudget(categorySum, "CATEGORY_SUM");
        }

        return new ResolvedBudget(0.0, "NOT_SET");
    }

    private ResolvedBudget resolveMonthlyBudget(List<Budget> yearBudgets, int month, double annualBudget) {
        Optional<Budget> explicitMonthly = yearBudgets.stream()
                .filter(b -> b.getMonth() == month && isAllCategory(b.getCategory()))
                .findFirst();
        if (explicitMonthly.isPresent()) {
            return new ResolvedBudget(explicitMonthly.get().getAllocatedAmount(), "MONTHLY_OVERALL");
        }

        double monthlyCategorySum = yearBudgets.stream()
                .filter(b -> b.getMonth() == month && !isAllCategory(b.getCategory()))
                .mapToDouble(Budget::getAllocatedAmount)
                .sum();
        if (monthlyCategorySum > 0) {
            return new ResolvedBudget(monthlyCategorySum, "MONTHLY_CATEGORY_SUM");
        }

        if (annualBudget > 0) {
            return new ResolvedBudget(round2(annualBudget / 12.0), "PRORATED_ANNUAL");
        }

        return new ResolvedBudget(0.0, "NOT_SET");
    }

    private List<MonthlyBudgetBreakdown> buildMonthlyBreakdown(List<Budget> yearBudgets,
                                                               List<ExpenseRecord> yearExpenses,
                                                               double annualBudget) {
        Map<Integer, Double> spendByMonth = new HashMap<>();
        Map<Integer, Long> countByMonth = new HashMap<>();

        for (ExpenseRecord expense : yearExpenses) {
            if (expense.getExpenseDate() == null) {
                continue;
            }
            int m = expense.getExpenseDate().getMonthValue();
            spendByMonth.merge(m, safeAmount(expense), Double::sum);
            countByMonth.merge(m, 1L, Long::sum);
        }

        List<MonthlyBudgetBreakdown> result = new ArrayList<>(12);
        double cumulative = 0.0;

        for (int m = 1; m <= 12; m++) {
            double allocated = round2(resolveMonthlyBudget(yearBudgets, m, annualBudget).amount());
            double actual = round2(spendByMonth.getOrDefault(m, 0.0));
            cumulative = round2(cumulative + actual);
            double remaining = round2(allocated - actual);
            double utilization = calculateUtilization(allocated, actual);
            long count = countByMonth.getOrDefault(m, 0L);

            result.add(new MonthlyBudgetBreakdown(
                    m,
                    Month.of(m).name(),
                    allocated,
                    actual,
                    cumulative,
                    remaining,
                    utilization,
                    count,
                    determineStatus(allocated, actual)
            ));
        }

        return result;
    }

    private List<QuarterlyBudgetBreakdown> buildQuarterlyBreakdown(List<MonthlyBudgetBreakdown> monthly) {
        List<QuarterlyBudgetBreakdown> quarters = new ArrayList<>(4);
        for (int q = 0; q < 4; q++) {
            int startIdx = q * 3;
            List<MonthlyBudgetBreakdown> slice = monthly.subList(startIdx, startIdx + 3);
            double allocated = round2(slice.stream().mapToDouble(MonthlyBudgetBreakdown::allocatedBudget).sum());
            double actual = round2(slice.stream().mapToDouble(MonthlyBudgetBreakdown::actualSpent).sum());
            long count = slice.stream().mapToLong(MonthlyBudgetBreakdown::expenseCount).sum();

            quarters.add(new QuarterlyBudgetBreakdown(
                    "Q" + (q + 1),
                    allocated,
                    actual,
                    round2(allocated - actual),
                    calculateUtilization(allocated, actual),
                    count,
                    determineStatus(allocated, actual)
            ));
        }
        return quarters;
    }

    private List<CategoryBudgetAnalysis> buildYearlyCategoryBreakdown(List<Budget> yearBudgets,
                                                                      List<ExpenseRecord> yearExpenses,
                                                                      double totalSpent) {
        Map<String, Double> budgetsByCategory = sumCategoryBudgetsForYear(yearBudgets);
        return aggregateCategories(budgetsByCategory, yearExpenses, totalSpent);
    }

    private List<CategoryBudgetAnalysis> buildMonthlyCategoryBreakdown(List<Budget> yearBudgets,
                                                                       int month,
                                                                       List<ExpenseRecord> monthExpenses,
                                                                       double totalSpent) {
        Map<String, Double> yearlyCategoryBudgets = sumCategoryBudgetsForYear(yearBudgets);
        Map<String, Double> monthlyCategoryBudgets = new LinkedHashMap<>();

        for (Budget b : yearBudgets) {
            if (b.getMonth() == month && !isAllCategory(b.getCategory())) {
                monthlyCategoryBudgets.put(b.getCategory().trim(), round2(b.getAllocatedAmount()));
            }
        }

        for (Map.Entry<String, Double> entry : yearlyCategoryBudgets.entrySet()) {
            boolean hasExplicitMonth = monthlyCategoryBudgets.keySet().stream()
                    .anyMatch(k -> k.equalsIgnoreCase(entry.getKey()));
            if (!hasExplicitMonth && entry.getValue() > 0) {
                monthlyCategoryBudgets.put(entry.getKey(), round2(entry.getValue() / 12.0));
            }
        }

        return aggregateCategories(monthlyCategoryBudgets, monthExpenses, totalSpent);
    }

    private List<CategoryBudgetAnalysis> aggregateCategories(Map<String, Double> budgetsByCategory,
                                                             List<ExpenseRecord> expenses,
                                                             double totalSpent) {
        Map<String, String> canonicalNames = new LinkedHashMap<>();
        Map<String, Double> budgetMap = new HashMap<>();
        Map<String, Double> spendMap = new HashMap<>();
        Map<String, Long> countMap = new HashMap<>();

        for (Map.Entry<String, Double> entry : budgetsByCategory.entrySet()) {
            String key = entry.getKey().toLowerCase(Locale.ROOT);
            canonicalNames.putIfAbsent(key, entry.getKey());
            budgetMap.put(key, entry.getValue());
        }

        for (ExpenseRecord expense : expenses) {
            String displayCategory = normalizeExpenseCategory(expense.getCategory());
            String key = displayCategory.toLowerCase(Locale.ROOT);
            canonicalNames.putIfAbsent(key, displayCategory);
            spendMap.merge(key, safeAmount(expense), Double::sum);
            countMap.merge(key, 1L, Long::sum);
        }

        List<CategoryBudgetAnalysis> list = new ArrayList<>();
        for (Map.Entry<String, String> entry : canonicalNames.entrySet()) {
            String key = entry.getKey();
            double allocated = round2(budgetMap.getOrDefault(key, 0.0));
            double actual = round2(spendMap.getOrDefault(key, 0.0));
            long count = countMap.getOrDefault(key, 0L);
            double share = totalSpent > 0 ? round2((actual / totalSpent) * 100.0) : 0.0;

            list.add(new CategoryBudgetAnalysis(
                    entry.getValue(),
                    allocated,
                    actual,
                    round2(allocated - actual),
                    calculateUtilization(allocated, actual),
                    share,
                    count,
                    determineStatus(allocated, actual)
            ));
        }

        list.sort(Comparator.comparingDouble(CategoryBudgetAnalysis::actualSpent).reversed()
                .thenComparing(Comparator.comparingDouble(CategoryBudgetAnalysis::allocatedBudget).reversed())
                .thenComparing(CategoryBudgetAnalysis::category));
        return list;
    }

    private Map<String, Double> sumCategoryBudgetsForYear(List<Budget> yearBudgets) {
        Map<String, Double> annualExplicit = new LinkedHashMap<>();
        Map<String, Double> monthlySum = new LinkedHashMap<>();
        Map<String, String> canonical = new HashMap<>();

        for (Budget b : yearBudgets) {
            if (isAllCategory(b.getCategory())) {
                continue;
            }
            String trimmed = b.getCategory().trim();
            String key = trimmed.toLowerCase(Locale.ROOT);
            canonical.putIfAbsent(key, trimmed);

            if (b.getMonth() == Budget.ANNUAL_MONTH) {
                annualExplicit.put(key, b.getAllocatedAmount());
            } else if (b.getMonth() >= 1 && b.getMonth() <= 12) {
                monthlySum.merge(key, b.getAllocatedAmount(), Double::sum);
            }
        }

        Map<String, Double> result = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : canonical.entrySet()) {
            String key = entry.getKey();
            double amount = annualExplicit.containsKey(key)
                    ? annualExplicit.get(key)
                    : monthlySum.getOrDefault(key, 0.0);
            result.put(entry.getValue(), round2(amount));
        }
        return result;
    }

    private BudgetAlertItem createAlert(int year, Integer month, String category,
                                        double allocated, double spent,
                                        double utilization, String label) {
        boolean over = utilization >= 100.0;
        String severity = over ? "CRITICAL" : "WARNING";
        String message = over
                ? label + " exceeded by " + round2(spent - allocated) + " (" + utilization + "% used)"
                : label + " reached " + utilization + "% utilization";
        return new BudgetAlertItem(year, month, category, allocated, spent, utilization, severity, message);
    }

    private void validateYear(int year) {
        if (year < 2000 || year > 2100) {
            throw new IllegalArgumentException("Year must be between 2000 and 2100");
        }
    }

    private int normalizeMonth(Integer month) {
        if (month == null) {
            return Budget.ANNUAL_MONTH;
        }
        if (month < 0 || month > 12) {
            throw new IllegalArgumentException("Month must be 0 (annual) or between 1 and 12");
        }
        return month;
    }

    private String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return Budget.ALL_CATEGORIES;
        }
        String trimmed = category.trim();
        return Budget.ALL_CATEGORIES.equalsIgnoreCase(trimmed) ? Budget.ALL_CATEGORIES : trimmed;
    }

    private String normalizeExpenseCategory(String category) {
        return (category == null || category.isBlank()) ? "Uncategorized" : category.trim();
    }

    private boolean isAllCategory(String category) {
        return category == null || category.isBlank()
                || Budget.ALL_CATEGORIES.equalsIgnoreCase(category.trim());
    }

    private double safeAmount(ExpenseRecord expense) {
        return expense.getAmount() != null ? expense.getAmount() : 0.0;
    }

    private double calculateUtilization(double allocated, double spent) {
        if (allocated <= 0) {
            return 0.0;
        }
        return round2((spent / allocated) * 100.0);
    }

    private double calculateChangePercentage(double previous, double current) {
        if (previous <= 0) {
            return 0.0;
        }
        return round2(((current - previous) / previous) * 100.0);
    }

    private String determineStatus(double allocated, double spent) {
        if (allocated <= 0) {
            return "NOT_SET";
        }
        if (spent > allocated) {
            return "OVER_BUDGET";
        }
        if (calculateUtilization(allocated, spent) >= NEAR_LIMIT_THRESHOLD_PERCENT) {
            return "NEAR_LIMIT";
        }
        return "UNDER_BUDGET";
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    private record ResolvedBudget(double amount, String source) {
    }
}
