package com.finsightai.controller;

import com.finsightai.model.Bill;
import com.finsightai.model.Budget;
import com.finsightai.repository.BillRepository;
import com.finsightai.repository.BudgetRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/budgets")
@CrossOrigin(origins = "http://localhost:3000")
public class BudgetController {

    private final BudgetRepository budgetRepository;
    private final BillRepository billRepository;

    public BudgetController(BudgetRepository budgetRepository, BillRepository billRepository) {
        this.budgetRepository = budgetRepository;
        this.billRepository = billRepository;
    }

    @GetMapping
    public ResponseEntity<?> getAllBudgets() {
        try {
            List<Budget> budgets = budgetRepository.findAll();
            return ResponseEntity.ok(Map.of("status", "success", "data", budgets));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> setBudget(@RequestBody Map<String, Object> body) {
        try {
            String category = (String) body.get("category");
            double limit = ((Number) body.get("monthlyLimit")).doubleValue();

            Optional<Budget> existing = budgetRepository.findByCategory(category);
            Budget budget = existing.orElse(new Budget());
            budget.setCategory(category);
            budget.setMonthlyLimit(limit);
            budget.setUpdatedAt(LocalDateTime.now());
            budgetRepository.save(budget);

            return ResponseEntity.ok(Map.of("status", "success", "data", budget));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    @GetMapping("/status")
    public ResponseEntity<?> getBudgetStatus() {
        try {
            List<Budget> budgets = budgetRepository.findAll();
            List<Bill> bills = billRepository.findAll(Sort.unsorted());

            // Calculate current month spend per category
            LocalDateTime startOfMonth = LocalDateTime.now().withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0);
            Map<String, Double> monthlySpend = new HashMap<>();
            for (Bill b : bills) {
                if (b.getUploadDate() != null && b.getUploadDate().isAfter(startOfMonth) && b.getAmount() != null) {
                    try {
                        double amt = Double.parseDouble(b.getAmount().replace(",", ""));
                        monthlySpend.merge(b.getCategory(), amt, Double::sum);
                    } catch (Exception ignored) {}
                }
            }

            List<Map<String, Object>> status = budgets.stream().map(budget -> {
                double spent = monthlySpend.getOrDefault(budget.getCategory(), 0.0);
                double limit = budget.getMonthlyLimit();
                double pct   = limit > 0 ? Math.min(100.0, (spent / limit) * 100) : 0;
                Map<String, Object> item = new HashMap<>();
                item.put("category", budget.getCategory());
                item.put("limit", limit);
                item.put("spent", spent);
                item.put("percentUsed", Math.round(pct));
                item.put("isOverBudget", spent > limit);
                item.put("isNearLimit", pct >= 80 && pct <= 100);
                return item;
            }).collect(Collectors.toList());

            return ResponseEntity.ok(Map.of("status", "success", "data", status));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteBudget(@PathVariable Long id) {
        try {
            budgetRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("status", "success", "message", "Budget deleted"));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }
}
