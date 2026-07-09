package com.finsightai.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import com.twilio.Twilio;
import com.twilio.rest.api.v2010.account.Message;
import com.twilio.type.PhoneNumber;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/whatsapp")
public class WhatsAppController {

    @Value("${twilio.account.sid}")
    private String accountSid;

    @Value("${twilio.auth.token}")
    private String authToken;

    @Value("${twilio.whatsapp.from}")
    private String fromNumber;

    @Value("${gemini.api.key}")
    private String geminiKey;

    private final BillRepository billRepository;
    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String GEMINI_URL =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=%s";

    public WhatsAppController(BillRepository billRepository) {
        this.billRepository = billRepository;
    }

    @PostConstruct
    public void init() {
        try {
            Twilio.init(accountSid, authToken);
            System.out.println("[WhatsApp] Twilio initialized ✅ Account: " + accountSid);
        } catch (Exception e) {
            System.out.println("[WhatsApp] Twilio init failed: " + e.getMessage());
        }
    }

    // ── Main Webhook ────────────────────────────────────────────────────────
    @PostMapping(value = "/webhook", consumes = MediaType.APPLICATION_FORM_URLENCODED_VALUE)
    public ResponseEntity<String> receiveWhatsApp(
            @RequestParam(value = "From", defaultValue = "") String from,
            @RequestParam(value = "Body", defaultValue = "") String body,
            @RequestParam(value = "NumMedia", defaultValue = "0") int numMedia,
            @RequestParam(value = "MediaUrl0", required = false) String mediaUrl,
            @RequestParam(value = "MediaContentType0", required = false) String mediaType
    ) {
        System.out.println("[WhatsApp] From=" + from + " | NumMedia=" + numMedia + " | Body=" + body);

        // Respond to Twilio immediately (must return 200 quickly)
        new Thread(() -> {
            try {
                if (numMedia > 0 && mediaUrl != null) {
                    handleImageMessage(from, mediaUrl);
                } else if (!body.isBlank()) {
                    handleTextMessage(from, body);
                } else {
                    sendReply(from,
                        "👋 Welcome to *SmartLedger AI*!\n\n" +
                        "📸 Send a *photo of any bill/receipt* to add it automatically.\n" +
                        "💬 Or type: _Swiggy food 450 rupees_\n\n" +
                        "Your bills appear instantly at http://localhost:3000 🚀"
                    );
                }
            } catch (Exception e) {
                System.out.println("[WhatsApp] Processing error: " + e.getMessage());
                e.printStackTrace();
                sendReply(from, "❌ Error: " + e.getMessage());
            }
        }).start();

        // Return empty TwiML — Twilio needs a quick 200 OK
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/xml"))
            .body("<Response></Response>");
    }

    // ── Handle image via Gemini Vision (no OCR, no memory spike) ────────────
    private void handleImageMessage(String from, String mediaUrl) throws Exception {
        sendReply(from, "⏳ Scanning your receipt with Gemini AI...");

        // Download image bytes from Twilio (needs Basic Auth)
        byte[] imageBytes = downloadFromTwilio(mediaUrl);
        String base64Image = Base64.getEncoder().encodeToString(imageBytes);
        // Determine mime type
        String mimeType = mediaUrl.contains(".png") ? "image/png" : "image/jpeg";

        // Call Gemini Vision with the image directly (no OCR needed)
        String prompt = """
            You are a GST-compliant Indian bookkeeping AI for Uttar Pradesh (UP), India.
            Analyze this receipt image and return a JSON object ONLY (no markdown, no extra text).
            
            {
              "category": one of ['Food & Dining','Travel','Supplies','Utilities','Entertainment','Healthcare','Software','Marketing','Other'],
              "vendor": "business name from the receipt",
              "amount": "total amount as decimal string in INR e.g. 450.00",
              "taxableAmount": "amount before GST",
              "gstSlab": GST rate as integer [0, 5, 12, 18, 28],
              "cgst": "CGST amount (half of GST)",
              "sgst": "SGST amount (UP state, half of GST)",
              "igst": "0.00",
              "isIntraState": true,
              "gstNumber": "vendor GSTIN if visible else empty string",
              "hsnCode": "HSN code if visible else empty string",
              "isTaxDeductible": true if business expense,
              "confidence": float 0.0-1.0,
              "aiSummary": "one sentence business description"
            }
            """;

        // Build Gemini multimodal request (text + image)
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        Map<String, Object> textPart = Map.of("text", prompt);
        Map<String, Object> inlineData = Map.of("mimeType", mimeType, "data", base64Image);
        Map<String, Object> imagePart = Map.of("inlineData", inlineData);
        Map<String, Object> content = Map.of("parts", List.of(textPart, imagePart));
        Map<String, Object> requestBody = Map.of("contents", List.of(content));

        ResponseEntity<JsonNode> response = restTemplate.postForEntity(
            String.format(GEMINI_URL, geminiKey),
            new HttpEntity<>(requestBody, headers),
            JsonNode.class
        );

        String rawJson = response.getBody()
            .path("candidates").get(0)
            .path("content").path("parts").get(0)
            .path("text").asText().trim();
        rawJson = rawJson.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();

        JsonNode parsed = objectMapper.readTree(rawJson);
        Bill bill = saveBillFromJson(parsed, "whatsapp_image");
        sendReply(from, buildReply(bill));
    }

    // ── Handle plain text (e.g. "Swiggy 450 rupees") ────────────────────────
    private void handleTextMessage(String from, String text) throws Exception {
        sendReply(from, "⏳ Processing: _" + text + "_");

        String prompt = """
            You are a GST-compliant Indian bookkeeping AI for Uttar Pradesh (UP), India.
            Parse this spoken/typed receipt description and return a JSON object ONLY.
            
            {
              "category": one of ['Food & Dining','Travel','Supplies','Utilities','Entertainment','Healthcare','Software','Marketing','Other'],
              "vendor": "vendor or service name",
              "amount": "amount in INR as decimal string e.g. 450.00",
              "taxableAmount": "amount before 18% GST",
              "gstSlab": 18,
              "cgst": "CGST = taxable * 9%",
              "sgst": "SGST = taxable * 9% (UP state)",
              "igst": "0.00",
              "isIntraState": true,
              "gstNumber": "",
              "hsnCode": "",
              "isTaxDeductible": true if business expense,
              "confidence": 0.85,
              "aiSummary": "one sentence description"
            }
            
            Receipt text: """ + text;

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        Map<String, Object> part = Map.of("text", prompt);
        Map<String, Object> content = Map.of("parts", List.of(part));
        Map<String, Object> requestBody = Map.of("contents", List.of(content));

        ResponseEntity<JsonNode> response = restTemplate.postForEntity(
            String.format(GEMINI_URL, geminiKey),
            new HttpEntity<>(requestBody, headers),
            JsonNode.class
        );

        String rawJson = response.getBody()
            .path("candidates").get(0)
            .path("content").path("parts").get(0)
            .path("text").asText().trim();
        rawJson = rawJson.replaceAll("(?s)```json\\s*", "").replaceAll("```", "").trim();
        JsonNode parsed = objectMapper.readTree(rawJson);

        Bill bill = saveBillFromJson(parsed, "whatsapp_text");
        bill.setExtractedText(text);
        billRepository.save(bill);
        sendReply(from, buildReply(bill));
    }

    // ── Save bill from Gemini JSON response ──────────────────────────────────
    private Bill saveBillFromJson(JsonNode p, String filename) {
        Bill bill = new Bill(filename, "", p.path("category").asText("Other"), p.path("amount").asText("0"));
        bill.setVendor(p.path("vendor").asText("Unknown"));
        bill.setTaxAmount(p.path("cgst").asText("0"));
        bill.setIsTaxDeductible(p.path("isTaxDeductible").asBoolean(true));
        bill.setAiSummary(p.path("aiSummary").asText("WhatsApp receipt"));
        bill.setConfidence(p.path("confidence").asDouble(0.85));
        bill.setIsAnomaly(false);
        bill.setGstSlab(p.path("gstSlab").asInt(18));
        bill.setCgst(p.path("cgst").asText("0"));
        bill.setSgst(p.path("sgst").asText("0"));
        bill.setIgst(p.path("igst").asText("0"));
        bill.setIsIntraState(p.path("isIntraState").asBoolean(true));
        bill.setTaxableAmount(p.path("taxableAmount").asText("0"));
        bill.setGstNumber(p.path("gstNumber").asText(""));
        bill.setHsnCode(p.path("hsnCode").asText(""));
        return billRepository.save(bill);
    }

    // ── Build WhatsApp reply ──────────────────────────────────────────────────
    private String buildReply(Bill bill) {
        String vendor   = bill.getVendor() != null ? bill.getVendor() : "Unknown";
        String amount   = bill.getAmount() != null ? "₹" + bill.getAmount() : "—";
        String category = bill.getCategory() != null ? bill.getCategory() : "Other";
        String gstRate  = bill.getGstSlab() != null ? bill.getGstSlab() + "%" : "18%";
        String cgst     = bill.getCgst() != null ? "₹" + bill.getCgst() : "—";
        String sgst     = bill.getSgst() != null ? "₹" + bill.getSgst() : "—";
        String itc      = Boolean.TRUE.equals(bill.getIsTaxDeductible()) ? "✅ Yes" : "❌ No";
        String summary  = bill.getAiSummary() != null ? bill.getAiSummary() : "";

        return "✅ *Bill Added to SmartLedger!*\n\n" +
               "🏪 *Vendor:* " + vendor + "\n" +
               "📂 *Category:* " + category + "\n" +
               "💰 *Amount:* " + amount + "\n" +
               "🧾 *GST:* " + gstRate + " | CGST: " + cgst + " | SGST: " + sgst + "\n" +
               "📋 *ITC Eligible:* " + itc + "\n" +
               "🤖 " + summary + "\n\n" +
               "📊 Dashboard: http://localhost:3000";
    }

    // ── Download media from Twilio with Basic Auth ────────────────────────────
    private byte[] downloadFromTwilio(String mediaUrl) throws Exception {
        String creds = Base64.getEncoder().encodeToString((accountSid + ":" + authToken).getBytes());
        HttpClient client = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.ALWAYS)   // Twilio returns 307 redirect to CDN
            .build();
        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create(mediaUrl))
            .header("Authorization", "Basic " + creds)
            .GET()
            .build();
        HttpResponse<byte[]> resp = client.send(req, HttpResponse.BodyHandlers.ofByteArray());
        if (resp.statusCode() != 200)
            throw new Exception("Twilio media download failed: HTTP " + resp.statusCode());
        System.out.println("[WhatsApp] Downloaded image: " + resp.body().length + " bytes");
        return resp.body();
    }

    // ── Send WhatsApp reply ───────────────────────────────────────────────────
    private void sendReply(String to, String text) {
        try {
            Message.creator(new PhoneNumber(to), new PhoneNumber(fromNumber), text).create();
            System.out.println("[WhatsApp] Reply sent to " + to);
        } catch (Exception e) {
            System.out.println("[WhatsApp] Reply send failed: " + e.getMessage());
        }
    }
}
