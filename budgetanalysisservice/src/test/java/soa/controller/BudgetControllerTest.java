package soa.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import soa.dto.YearlyBudgetAnalysisResponse;
import soa.entity.Budget;
import soa.service.BudgetAnalysisService;

import java.util.List;
import java.util.NoSuchElementException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class BudgetControllerTest {

    @Mock
    private BudgetAnalysisService budgetAnalysisService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(new BudgetController(budgetAnalysisService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    void addBudgetReturnsCreated() throws Exception {
        Budget saved = new Budget(1L, 2026, 0, "ALL", 150000.0, "FY 2026");
        when(budgetAnalysisService.createBudget(any())).thenReturn(saved);

        mockMvc.perform(post("/budgets/add")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "year": 2026,
                                  "month": 0,
                                  "category": "ALL",
                                  "allocatedAmount": 150000.0,
                                  "notes": "FY 2026"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.year").value(2026))
                .andExpect(jsonPath("$.allocatedAmount").value(150000.0));
    }

    @Test
    void addBudgetValidatesRequestBody() throws Exception {
        mockMvc.perform(post("/budgets/add")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "year": 1990,
                                  "allocatedAmount": -100
                                }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getYearlyAnalysisReturnsSummary() throws Exception {
        YearlyBudgetAnalysisResponse response = new YearlyBudgetAnalysisResponse(
                2026, 120000.0, "ANNUAL_OVERALL", 45000.0, 75000.0,
                37.5, "UNDER_BUDGET", 10L, 3750.0, "MARCH", 12000.0,
                List.of(), List.of(), List.of()
        );
        when(budgetAnalysisService.getYearlyAnalysis(2026)).thenReturn(response);

        mockMvc.perform(get("/budgets/analysis/year/2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.year").value(2026))
                .andExpect(jsonPath("$.annualBudget").value(120000.0))
                .andExpect(jsonPath("$.status").value("UNDER_BUDGET"));
    }

    @Test
    void getMissingBudgetReturnsNotFound() throws Exception {
        when(budgetAnalysisService.getBudgetById(99L))
                .thenThrow(new NoSuchElementException("Budget not found with id: 99"));

        mockMvc.perform(get("/budgets/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
