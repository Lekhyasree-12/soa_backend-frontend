package soa.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import soa.entity.Expense;
import soa.repository.ExpenseRepository;

@Service
public class ExpenseService {

    @Autowired
    private ExpenseRepository expenseRepository;

    // Add Expense
    public Expense addExpense(Expense expense) {
        return expenseRepository.save(expense);
    }

    // Get All Expenses
    public List<Expense> getAllExpenses() {
        return expenseRepository.findAll();
    }

    // Update Expense
    public Expense updateExpense(Long id, Expense expense) {

        Optional<Expense> existingExpense = expenseRepository.findById(id);

        if (existingExpense.isPresent()) {
            Expense update = existingExpense.get();

            update.setTitle(expense.getTitle());
            update.setAmount(expense.getAmount());
            update.setCategory(expense.getCategory());
            update.setExpenseDate(expense.getExpenseDate());
            if (expense.getEmployeeEmail() != null) {
                String trimmed = expense.getEmployeeEmail().trim();
                update.setEmployeeEmail(trimmed.isEmpty() ? null : trimmed);
            }

            return expenseRepository.save(update);
        }

        return null;
    }

    // Delete Expense
    public String deleteExpense(Long id) {

        if (expenseRepository.existsById(id)) {
            expenseRepository.deleteById(id);
            return "Expense Deleted Successfully";
        }

        return "Expense Not Found";
    }
}