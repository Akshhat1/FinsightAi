package com.finsightai.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/forecast")
@CrossOrigin(origins = "http://localhost:3000")
public class ForecastController {

    private final BillRepository billRepository;
    private final RestTemplate restTemplate = new RestTemplate();

    public ForecastController(BillRepository billRepository) {
        this.billRepository = billRepository;
    }

    @GetMapping
    public ResponseEntity<?> getForecast() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.ASC, "uploadDate"));
            DateTimeFormatter mFmt = DateTimeFormatter.ofPattern("yyyy-MM");

            // Group by month → total spend
            Map<String, Double> monthly = new LinkedHashMap<>();
            for (Bill b : bills) {
                if (b.getUploadDate() == null || b.getAmount() == null) continue;
                String month = b.getUploadDate().format(mFmt) + "-01";
                try {
                    double amt = Double.parseDouble(b.getAmount().replace(",", ""));
                    monthly.merge(month, amt, Double::sum);
                } catch (Exception ignored) {}
            }

            List<Map<String, Object>> history = monthly.entrySet().stream()
                .map(e -> Map.<String, Object>of("ds", e.getKey(), "y", Math.round(e.getValue() * 100.0) / 100.0))
                .collect(Collectors.toList());

            if (history.isEmpty()) {
                return ResponseEntity.ok(Map.of("status", "success", "history", List.of(), "forecast", List.of(),
                    "message", "No historical data yet. Upload more receipts!"));
            }

            // Call Python Prophet service
            HttpHeaders h = new HttpHeaders();
            h.setContentType(MediaType.APPLICATION_JSON);
            Map<String, Object> body = Map.of("history", history, "periods", 3);

            try {
                ResponseEntity<JsonNode> resp = restTemplate.postForEntity(
                    "http://localhost:8000/api/forecast",
                    new HttpEntity<>(body, h), JsonNode.class);

                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "history", history,
                    "forecast", resp.getBody().get("forecast")
                ));
            } catch (Exception e) {
                // Python service unavailable — return history only
                return ResponseEntity.ok(Map.of(
                    "status", "success",
                    "history", history,
                    "forecast", List.of(),
                    "message", "Forecast service unavailable. Showing historical data only."
                ));
            }
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }
}
