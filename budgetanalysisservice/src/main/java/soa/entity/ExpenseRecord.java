package soa.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;

import java.time.LocalDate;

/**
 * Read-only view of the shared {@code expenses} table managed by expenseservice.
 */
@Entity
@Immutable
@Table(name = "expenses")
public class ExpenseRecord {

    @Id
    private Long id;

    private String title;

    private Double amount;

    private String category;

    private LocalDate expenseDate;

    private String employeeEmail;

    public ExpenseRecord() {
    }

    public ExpenseRecord(Long id, String title, Double amount, String category, LocalDate expenseDate) {
        this(id, title, amount, category, expenseDate, null);
    }

    public ExpenseRecord(Long id, String title, Double amount, String category,
                         LocalDate expenseDate, String employeeEmail) {
        this.id = id;
        this.title = title;
        this.amount = amount;
        this.category = category;
        this.expenseDate = expenseDate;
        this.employeeEmail = employeeEmail;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public Double getAmount() {
        return amount;
    }

    public String getCategory() {
        return category;
    }

    public LocalDate getExpenseDate() {
        return expenseDate;
    }

    public String getEmployeeEmail() {
        return employeeEmail;
    }
}
