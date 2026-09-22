package soa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import soa.entity.Expense;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

}