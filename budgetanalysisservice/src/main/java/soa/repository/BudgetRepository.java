package soa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import soa.entity.Budget;

import java.util.List;
import java.util.Optional;

public interface BudgetRepository extends JpaRepository<Budget, Long> {

    List<Budget> findByYearOrderByMonthAscCategoryAsc(Integer year);

    List<Budget> findByYearAndMonth(Integer year, Integer month);

    Optional<Budget> findByYearAndMonthAndCategoryIgnoreCase(Integer year, Integer month, String category);

    @Query("SELECT DISTINCT b.year FROM Budget b ORDER BY b.year DESC")
    List<Integer> findDistinctBudgetYears();
}
