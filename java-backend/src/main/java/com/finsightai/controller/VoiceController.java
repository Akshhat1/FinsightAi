package com.finsightai.controller;

import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import com.finsightai.service.AiProcessingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/bills/voice")
@CrossOrigin(origins = "http://localhost:3000")
public class VoiceController {

    private final AiProcessingService aiProcessingService;
    private final BillRepository billRepository;

    public VoiceController(AiProcessingService aiProcessingService, BillRepository billRepository) {
        this.aiProcessingService = aiProcessingService;
        this.billRepository = billRepository;
    }

    @PostMapping
    public ResponseEntity<?> processVoiceBill(@RequestBody Map<String, String> body) {
        try {
            String text = body.getOrDefault("text", "").trim();
            if (text.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("status", "error", "message", "Voice text is empty."));
            }

            Map<String, Object> aiResult = aiProcessingService.processVoiceText(text);

            Bill bill = new Bill("voice_input", text,
                (String) aiResult.get("category"),
                (String) aiResult.get("amount"));
            bill.setVendor((String) aiResult.get("vendor"));
            bill.setTaxAmount((String) aiResult.get("taxAmount"));
            bill.setIsTaxDeductible((Boolean) aiResult.getOrDefault("isTaxDeductible", false));
            bill.setAiSummary((String) aiResult.get("aiSummary"));
            if (aiResult.get("confidence") != null)
                bill.setConfidence(((Number) aiResult.get("confidence")).doubleValue());
            bill.setIsAnomaly((Boolean) aiResult.getOrDefault("isAnomaly", false));
            bill.setAnomalyReason((String) aiResult.get("anomalyReason"));
            bill.setGstNumber((String) aiResult.getOrDefault("gstNumber", ""));
            bill.setHsnCode((String) aiResult.getOrDefault("hsnCode", ""));
            if (aiResult.get("gstSlab") != null)
                bill.setGstSlab(((Number) aiResult.get("gstSlab")).intValue());
            bill.setCgst((String) aiResult.getOrDefault("cgst", "0"));
            bill.setSgst((String) aiResult.getOrDefault("sgst", "0"));
            bill.setIgst((String) aiResult.getOrDefault("igst", "0"));
            bill.setIsIntraState((Boolean) aiResult.getOrDefault("isIntraState", true));
            bill.setTaxableAmount((String) aiResult.getOrDefault("taxableAmount", "0"));

            billRepository.save(bill);

            return ResponseEntity.ok(Map.of(
                "status", "success",
                "message", "Voice receipt processed successfully",
                "data", bill
            ));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }
}
