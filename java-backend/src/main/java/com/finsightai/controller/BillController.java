package com.finsightai.controller;

import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import com.finsightai.service.AiProcessingService;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/bills")
@CrossOrigin(origins = "http://localhost:3000")
public class BillController {

    private final BillRepository billRepository;
    private final AiProcessingService aiProcessingService;

    public BillController(BillRepository billRepository, AiProcessingService aiProcessingService) {
        this.billRepository = billRepository;
        this.aiProcessingService = aiProcessingService;
    }

    // ── GET all bills ────────────────────────────────────────────────────────
    @GetMapping
    public ResponseEntity<?> getAllBills() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.DESC, "id"));
            return ResponseEntity.ok(Map.of("status", "success", "data", bills));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    // ── POST upload & process a bill ─────────────────────────────────────────
    @PostMapping("/upload")
    public ResponseEntity<?> uploadBill(@RequestParam("file") MultipartFile file) {
        try {
            Map<String, Object> aiResult = aiProcessingService.processBillImage(file);
            Bill bill = buildBill(file.getOriginalFilename(), aiResult);
            billRepository.save(bill);
            return ResponseEntity.ok(Map.of("status", "success", "message", "Bill processed successfully", "data", bill));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    private Bill buildBill(String filename, Map<String, Object> r) {
        Bill bill = new Bill(filename,
            (String) r.get("extractedText"),
            (String) r.get("category"),
            (String) r.get("amount"));
        bill.setVendor((String) r.get("vendor"));
        bill.setTaxAmount((String) r.get("taxAmount"));
        bill.setIsTaxDeductible((Boolean) r.getOrDefault("isTaxDeductible", false));
        bill.setAiSummary((String) r.get("aiSummary"));
        if (r.get("confidence") != null) bill.setConfidence(((Number) r.get("confidence")).doubleValue());
        bill.setIsAnomaly((Boolean) r.getOrDefault("isAnomaly", false));
        bill.setAnomalyReason((String) r.get("anomalyReason"));
        // GST fields
        bill.setGstNumber((String) r.getOrDefault("gstNumber", ""));
        bill.setHsnCode((String) r.getOrDefault("hsnCode", ""));
        if (r.get("gstSlab") != null) bill.setGstSlab(((Number) r.get("gstSlab")).intValue());
        bill.setCgst((String) r.getOrDefault("cgst", "0"));
        bill.setSgst((String) r.getOrDefault("sgst", "0"));
        bill.setIgst((String) r.getOrDefault("igst", "0"));
        bill.setIsIntraState((Boolean) r.getOrDefault("isIntraState", true));
        bill.setTaxableAmount((String) r.getOrDefault("taxableAmount", "0"));
        return bill;
    }

    // ── GET anomaly alerts ────────────────────────────────────────────────────
    @GetMapping("/anomalies")
    public ResponseEntity<?> getAnomalies() {
        try {
            List<Bill> anomalies = billRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))
                .stream()
                .filter(b -> Boolean.TRUE.equals(b.getIsAnomaly()))
                .collect(Collectors.toList());
            return ResponseEntity.ok(Map.of("status", "success", "data", anomalies));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    // ── POST NLP search ───────────────────────────────────────────────────────
    @PostMapping("/search")
    public ResponseEntity<?> searchBills(@RequestBody Map<String, String> body) {
        try {
            String query = body.getOrDefault("query", "");
            Map<String, Object> filters = aiProcessingService.parseSearchQuery(query);

            List<Bill> all = billRepository.findAll(Sort.by(Sort.Direction.DESC, "id"));
            List<Bill> filtered = all.stream().filter(b -> {
                // Filter by category
                if (filters.containsKey("category")) {
                    String cat = (String) filters.get("category");
                    if (cat != null && !cat.isBlank() && !cat.equalsIgnoreCase(b.getCategory())) return false;
                }
                // Filter by keyword in extractedText or vendor
                if (filters.containsKey("keyword")) {
                    String kw = ((String) filters.get("keyword")).toLowerCase();
                    String text = (b.getExtractedText() != null ? b.getExtractedText() : "") +
                                  (b.getVendor() != null ? b.getVendor() : "");
                    if (!kw.isBlank() && !text.toLowerCase().contains(kw)) return false;
                }
                // Filter by amount range
                if (b.getAmount() != null) {
                    try {
                        double amt = Double.parseDouble(b.getAmount().replace(",", ""));
                        if (filters.containsKey("minAmount")) {
                            double min = ((Number) filters.get("minAmount")).doubleValue();
                            if (amt < min) return false;
                        }
                        if (filters.containsKey("maxAmount")) {
                            double max = ((Number) filters.get("maxAmount")).doubleValue();
                            if (amt > max) return false;
                        }
                    } catch (Exception ignored) {}
                }
                return true;
            }).collect(Collectors.toList());

            return ResponseEntity.ok(Map.of("status", "success", "data", filtered, "appliedFilters", filters));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    // ── GET CSV tax report ────────────────────────────────────────────────────
    @GetMapping("/report/csv")
    public ResponseEntity<byte[]> downloadCsvReport() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.ASC, "uploadDate"));
            DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

            StringBuilder csv = new StringBuilder();
            csv.append("Date,Vendor,Category,Amount,Tax Amount,Tax Deductible,AI Summary,Anomaly,Anomaly Reason\n");

            for (Bill b : bills) {
                csv.append(csvCell(b.getUploadDate() != null ? b.getUploadDate().format(fmt) : "")).append(",");
                csv.append(csvCell(b.getVendor())).append(",");
                csv.append(csvCell(b.getCategory())).append(",");
                csv.append(csvCell(b.getAmount())).append(",");
                csv.append(csvCell(b.getTaxAmount())).append(",");
                csv.append(Boolean.TRUE.equals(b.getIsTaxDeductible()) ? "Yes" : "No").append(",");
                csv.append(csvCell(b.getAiSummary())).append(",");
                csv.append(Boolean.TRUE.equals(b.getIsAnomaly()) ? "Yes" : "No").append(",");
                csv.append(csvCell(b.getAnomalyReason())).append("\n");
            }

            byte[] bytes = csv.toString().getBytes("UTF-8");
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.parseMediaType("text/csv"));
            headers.setContentDispositionFormData("attachment", "finsight_tax_report.csv");
            headers.setContentLength(bytes.length);
            return ResponseEntity.ok().headers(headers).body(bytes);
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    private String csvCell(String value) {
        if (value == null) return "";
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }
}
