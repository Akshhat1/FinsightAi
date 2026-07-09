package com.finsightai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class AiProcessingService {

    @Value("${gemini.api.key}")
    private String geminiKey;

    @Autowired
    private BillRepository billRepository;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String GEMINI_URL_TEMPLATE =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=%s";

    // ── Process an uploaded image bill ───────────────────────────────────────
    public Map<String, Object> processBillImage(MultipartFile file) throws Exception {
        validateKey();

        // Step 1: OCR
        String rawText = callOcr(file);

        // Step 2: Gemini NLP (rich extraction + GST)
        Map<String, Object> geminiResult = callGemini(rawText);

        // Step 3: Anomaly Detection
        String category   = (String) geminiResult.getOrDefault("category", "Other");
        String amount     = (String) geminiResult.getOrDefault("amount", "0");
        Map<String, Object> anomaly = detectAnomaly(category, amount);

        geminiResult.put("isAnomaly",     anomaly.get("isAnomaly"));
        geminiResult.put("anomalyReason", anomaly.get("anomalyReason"));
        geminiResult.put("extractedText", rawText);
        return geminiResult;
    }

    // ── Process a voice/text receipt (no image) ───────────────────────────────
    public Map<String, Object> processVoiceText(String spokenText) throws Exception {
        validateKey();
        Map<String, Object> geminiResult = callGemini(spokenText);
        String category = (String) geminiResult.getOrDefault("category", "Other");
        String amount   = (String) geminiResult.getOrDefault("amount", "0");
        Map<String, Object> anomaly = detectAnomaly(category, amount);
        geminiResult.put("isAnomaly",     anomaly.get("isAnomaly"));
        geminiResult.put("anomalyReason", anomaly.get("anomalyReason"));
        geminiResult.put("extractedText", spokenText);
        return geminiResult;
    }

    // ── NLP natural-language search query parser ───────────────────────────────
    public Map<String, Object> parseSearchQuery(String query) {
        String prompt = """
            Parse the following natural language financial query into a JSON filter object ONLY.
            Use these keys (omit any that are not relevant):
            { "category": "...", "keyword": "...", "minAmount": number, "maxAmount": number }
            Query: """ + query;
        try {
            String raw = callGeminiRaw(prompt);
            return objectMapper.convertValue(objectMapper.readTree(raw), Map.class);
        } catch (Exception e) {
            return new HashMap<>();
        }
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private void validateKey() throws Exception {
        if (geminiKey == null || geminiKey.trim().isEmpty())
            throw new Exception("Gemini API Key is missing in application.properties.");
    }

    private String callOcr(MultipartFile file) throws Exception {
        String ocrUrl = "http://localhost:8000/api/extract";
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.MULTIPART_FORM_DATA);
        org.springframework.util.MultiValueMap<String, Object> body = new org.springframework.util.LinkedMultiValueMap<>();
        body.add("file", file.getResource());
        try {
            ResponseEntity<JsonNode> resp = restTemplate.postForEntity(
                ocrUrl, new HttpEntity<>(body, h), JsonNode.class);
            JsonNode d = resp.getBody().path("data");
            String merchant = d.path("merchant_name").asText("");
            String date     = d.path("date").asText("");
            String total    = d.path("total").asText("");
            String raw      = d.path("raw_text").asText("");
            return raw.isBlank() ? (merchant + " " + date + " " + total) : raw;
        } catch (Exception e) {
            throw new Exception("OCR service unavailable on port 8000. Is Python running?", e);
        }
    }

    private Map<String, Object> callGemini(String receiptText) {
        // Defaults
        String category = "Other", vendor = "Unknown", amount = "0",
               taxAmount = "0", cgst = "0", sgst = "0", igst = "0",
               taxableAmount = "0", hsnCode = "", gstNumber = "";
        boolean isTaxDeductible = true, isIntraState = true;
        int gstSlab = 18;
        double confidence = 0.5;
        String aiSummary = "Receipt processed via OCR.";

        String prompt = """
            You are a GST-compliant Indian bookkeeping AI for Uttar Pradesh (UP), India.
            Analyze the receipt text below and return a JSON object ONLY (no markdown, no extra text).
            
            Use exactly these keys:
            {
              "category": one of ['Food & Dining','Travel','Supplies','Utilities','Entertainment','Healthcare','Software','Marketing','Other'],
              "vendor": "business name",
              "amount": "total amount as decimal string in INR e.g. 450.00",
              "taxableAmount": "amount before GST as decimal string",
              "gstSlab": GST rate as integer — one of [0, 5, 12, 18, 28],
              "cgst": "CGST amount (half of GST on taxable amount) as decimal string",
              "sgst": "SGST amount (half of GST on taxable amount, UP state) as decimal string",
              "igst": "IGST amount (0.00 for intra-state UP transactions)",
              "isIntraState": true (UP to UP = true, inter-state = false),
              "gstNumber": "vendor GSTIN if visible else empty string",
              "hsnCode": "HSN or SAC code if detectable else empty string",
              "isTaxDeductible": true if this is a valid business expense,
              "confidence": float 0.0-1.0,
              "aiSummary": "one sentence business description"
            }
            
            Receipt text:
            """ + receiptText;

        try {
            String raw = callGeminiRaw(prompt);
            JsonNode parsed = objectMapper.readTree(raw);
            category        = parsed.path("category").asText(category);
            vendor          = parsed.path("vendor").asText(vendor);
            amount          = parsed.path("amount").asText(amount);
            taxableAmount   = parsed.path("taxableAmount").asText(taxableAmount);
            gstSlab         = parsed.path("gstSlab").asInt(gstSlab);
            cgst            = parsed.path("cgst").asText(cgst);
            sgst            = parsed.path("sgst").asText(sgst);
            igst            = parsed.path("igst").asText(igst);
            isIntraState    = parsed.path("isIntraState").asBoolean(true);
            gstNumber       = parsed.path("gstNumber").asText("");
            hsnCode         = parsed.path("hsnCode").asText("");
            isTaxDeductible = parsed.path("isTaxDeductible").asBoolean(true);
            confidence      = parsed.path("confidence").asDouble(0.5);
            aiSummary       = parsed.path("aiSummary").asText(aiSummary);
        } catch (Exception e) {
            System.out.println("[Gemini] Failed: " + e.getMessage() + ". Running keyword fallback.");
            category = keywordCategory(receiptText);
            // Compute GST at 18% default for UP intra-state
            try {
                double amt = Double.parseDouble(amount.replace(",",""));
                double taxable = amt / 1.18;
                double gstAmt  = amt - taxable;
                taxableAmount  = String.format("%.2f", taxable);
                cgst           = String.format("%.2f", gstAmt / 2);
                sgst           = String.format("%.2f", gstAmt / 2);
            } catch (Exception ignored) {}
            aiSummary = "Categorized via keyword fallback.";
        }

        Map<String, Object> result = new HashMap<>();
        result.put("category",        category);
        result.put("vendor",          vendor);
        result.put("amount",          amount);
        result.put("taxAmount",       cgst);   // legacy field
        result.put("taxableAmount",   taxableAmount);
        result.put("gstSlab",         gstSlab);
        result.put("cgst",            cgst);
        result.put("sgst",            sgst);
        result.put("igst",            igst);
        result.put("isIntraState",    isIntraState);
        result.put("gstNumber",       gstNumber);
        result.put("hsnCode",         hsnCode);
        result.put("isTaxDeductible", isTaxDeductible);
        result.put("confidence",      confidence);
        result.put("aiSummary",       aiSummary);
        return result;
    }

    private String callGeminiRaw(String prompt) throws Exception {
        HttpHeaders h = new HttpHeaders();
        h.setContentType(MediaType.APPLICATION_JSON);
        Map<String, Object> part = Map.of("text", prompt);
        Map<String, Object> content = Map.of("parts", List.of(part));
        Map<String, Object> body = Map.of("contents", List.of(content));

        ResponseEntity<JsonNode> resp = restTemplate.postForEntity(
            String.format(GEMINI_URL_TEMPLATE, geminiKey),
            new HttpEntity<>(body, h), JsonNode.class);

        String raw = resp.getBody()
            .path("candidates").get(0)
            .path("content").path("parts").get(0)
            .path("text").asText().trim();
        return raw.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();
    }

    private Map<String, Object> detectAnomaly(String category, String amount) {
        boolean isAnomaly = false;
        String reason = null;
        final String finalCat = category;
        try {
            double cur = Double.parseDouble(amount.replace(",", ""));
            if (cur > 0) {
                List<Double> hist = billRepository.findAll(Sort.unsorted()).stream()
                    .filter(b -> finalCat.equals(b.getCategory()) && b.getAmount() != null)
                    .map(b -> { try { return Double.parseDouble(b.getAmount().replace(",","")); } catch(Exception e){return 0.0;} })
                    .filter(a -> a > 0).toList();
                if (hist.size() >= 3) {
                    double avg = hist.stream().mapToDouble(Double::doubleValue).average().orElse(0);
                    double std = Math.sqrt(hist.stream().mapToDouble(a -> Math.pow(a - avg, 2)).average().orElse(0));
                    if (std > 0 && (cur - avg) / std > 2.5) {
                        isAnomaly = true;
                        reason = String.format("Spend ₹%.2f is %.1fx above avg ₹%.2f for %s", cur, cur / avg, avg, category);
                    }
                }
            }
        } catch (Exception e) { System.out.println("[Anomaly] Skipped: " + e.getMessage()); }
        return Map.of("isAnomaly", isAnomaly, "anomalyReason", reason != null ? reason : "");
    }

    private String keywordCategory(String text) {
        String l = text.toLowerCase();
        if (l.contains("restaurant")||l.contains("cafe")||l.contains("swiggy")||l.contains("zomato")||l.contains("food")) return "Food & Dining";
        if (l.contains("uber")||l.contains("ola")||l.contains("irctc")||l.contains("flight")||l.contains("hotel")) return "Travel";
        if (l.contains("flipkart")||l.contains("amazon")||l.contains("office")||l.contains("stationery")) return "Supplies";
        if (l.contains("electric")||l.contains("jio")||l.contains("airtel")||l.contains("water")||l.contains("internet")) return "Utilities";
        if (l.contains("clinic")||l.contains("hospital")||l.contains("pharmacy")||l.contains("apollo")) return "Healthcare";
        return "Other";
    }
}
