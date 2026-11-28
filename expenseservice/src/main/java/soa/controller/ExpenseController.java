package soa.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import soa.entity.Expense;
import soa.service.ExpenseService;

@RestController
@RequestMapping("/expenses")
public class ExpenseController {

    @Autowired
    private ExpenseService expenseService;

    // Add Expense
    @PostMapping("/add")
    public Expense addExpense(@RequestBody Expense expense,
                              @RequestHeader(value = "X-User-Email", required = false) String userEmail) {
        if ((expense.getEmployeeEmail() == null || expense.getEmployeeEmail().isBlank())
                && userEmail != null && !userEmail.isBlank()) {
            expense.setEmployeeEmail(userEmail.trim());
        }
        return expenseService.addExpense(expense);
    }

    // Get All Expenses
    @GetMapping("/all")
    public List<Expense> getAllExpenses() {
        return expenseService.getAllExpenses();
    }

    // Update Expense
    @PutMapping("/update/{id}")
    public Expense updateExpense(@PathVariable Long id,
                                 @RequestBody Expense expense) {
        return expenseService.updateExpense(id, expense);
    }

    // Delete Expense
    @DeleteMapping("/delete/{id}")
    public String deleteExpense(@PathVariable Long id) {
        return expenseService.deleteExpense(id);
    }
}