package soa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import soa.entity.ExpenseRecord;

import java.time.LocalDate;
import java.util.List;

public interface ExpenseRecordRepository extends JpaRepository<ExpenseRecord, Long> {

    @Query("SELECT e FROM ExpenseRecord e WHERE e.expenseDate >= :startDate AND e.expenseDate <= :endDate")
    List<ExpenseRecord> findByExpenseDateBetween(@Param("startDate") LocalDate startDate,
                                                 @Param("endDate") LocalDate endDate);

    @Query("SELECT DISTINCT YEAR(e.expenseDate) FROM ExpenseRecord e WHERE e.expenseDate IS NOT NULL ORDER BY YEAR(e.expenseDate) DESC")
    List<Integer> findDistinctExpenseYears();
}
