package com.finsightai.controller;

import com.finsightai.model.Bill;
import com.finsightai.repository.BillRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/gst")
@CrossOrigin(origins = "http://localhost:3000")
public class GstController {

    private final BillRepository billRepository;

    public GstController(BillRepository billRepository) {
        this.billRepository = billRepository;
    }

    // ── GST Summary ────────────────────────────────────────────────────────────
    @GetMapping("/summary")
    public ResponseEntity<?> getGstSummary() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.DESC, "id"));

            double totalCgst = 0, totalSgst = 0, totalIgst = 0, totalTaxable = 0;
            Map<Integer, Double> slabBreakdown = new LinkedHashMap<>();

            for (Bill b : bills) {
                totalCgst    += parseD(b.getCgst());
                totalSgst    += parseD(b.getSgst());
                totalIgst    += parseD(b.getIgst());
                totalTaxable += parseD(b.getTaxableAmount());
                if (b.getGstSlab() != null) {
                    slabBreakdown.merge(b.getGstSlab(), parseD(b.getCgst()) + parseD(b.getSgst()) + parseD(b.getIgst()), Double::sum);
                }
            }

            double totalGst = totalCgst + totalSgst + totalIgst;
            double itcEligible = bills.stream()
                .filter(b -> Boolean.TRUE.equals(b.getIsTaxDeductible()))
                .mapToDouble(b -> parseD(b.getCgst()) + parseD(b.getSgst()) + parseD(b.getIgst()))
                .sum();

            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("totalTaxableAmount", round(totalTaxable));
            summary.put("totalCgst", round(totalCgst));
            summary.put("totalSgst", round(totalSgst));
            summary.put("totalIgst", round(totalIgst));
            summary.put("totalGstPaid", round(totalGst));
            summary.put("itcEligible", round(itcEligible));
            summary.put("slabBreakdown", slabBreakdown);
            summary.put("totalBills", bills.size());
            summary.put("state", "Uttar Pradesh (UP) — State Code 09");

            return ResponseEntity.ok(Map.of("status", "success", "data", summary));
        } catch (Exception e) {
            return ResponseEntity.status(500).body(Map.of("status", "error", "message", e.getMessage()));
        }
    }

    // ── GSTR-1 CSV (B2B Purchase Register) ────────────────────────────────────
    @GetMapping("/report/gstr1")
    public ResponseEntity<byte[]> downloadGstr1() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.ASC, "uploadDate"));
            DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy");

            StringBuilder csv = new StringBuilder();
            csv.append("GSTIN of Supplier,Trade/Legal Name,Invoice Date,HSN/SAC Code,")
               .append("Taxable Value (₹),GST Rate (%),CGST (₹),SGST (₹),IGST (₹),Total Invoice Value (₹),")
               .append("Category,Tax Deductible,AI Summary\n");

            for (Bill b : bills) {
                csv.append(cell(b.getGstNumber() != null && !b.getGstNumber().isBlank() ? b.getGstNumber() : "09AAAAA0000A1Z5")).append(",");
                csv.append(cell(b.getVendor())).append(",");
                csv.append(b.getUploadDate() != null ? b.getUploadDate().format(fmt) : "").append(",");
                csv.append(cell(b.getHsnCode())).append(",");
                csv.append(parseD(b.getTaxableAmount())).append(",");
                csv.append(b.getGstSlab() != null ? b.getGstSlab() : 18).append(",");
                csv.append(parseD(b.getCgst())).append(",");
                csv.append(parseD(b.getSgst())).append(",");
                csv.append(parseD(b.getIgst())).append(",");
                csv.append(parseD(b.getAmount())).append(",");
                csv.append(cell(b.getCategory())).append(",");
                csv.append(Boolean.TRUE.equals(b.getIsTaxDeductible()) ? "Yes" : "No").append(",");
                csv.append(cell(b.getAiSummary())).append("\n");
            }

            return buildCsvResponse(csv.toString(), "gstr1_finsightai.csv");
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    // ── GSTR-3B Summary CSV ────────────────────────────────────────────────────
    @GetMapping("/report/gstr3b")
    public ResponseEntity<byte[]> downloadGstr3b() {
        try {
            List<Bill> bills = billRepository.findAll(Sort.by(Sort.Direction.ASC, "uploadDate"));

            // Group by month
            Map<String, double[]> monthly = new LinkedHashMap<>();
            DateTimeFormatter mFmt = DateTimeFormatter.ofPattern("MM/yyyy");
            for (Bill b : bills) {
                String month = b.getUploadDate() != null ? b.getUploadDate().format(mFmt) : "Unknown";
                monthly.computeIfAbsent(month, k -> new double[4]);  // [taxable, cgst, sgst, igst]
                monthly.get(month)[0] += parseD(b.getTaxableAmount());
                monthly.get(month)[1] += parseD(b.getCgst());
                monthly.get(month)[2] += parseD(b.getSgst());
                monthly.get(month)[3] += parseD(b.getIgst());
            }

            StringBuilder csv = new StringBuilder();
            csv.append("Tax Period,Taxable Value (₹),CGST (₹),SGST/UTGST (₹),IGST (₹),Total GST (₹)\n");
            for (Map.Entry<String, double[]> e : monthly.entrySet()) {
                double[] v = e.getValue();
                csv.append(e.getKey()).append(",")
                   .append(String.format("%.2f", v[0])).append(",")
                   .append(String.format("%.2f", v[1])).append(",")
                   .append(String.format("%.2f", v[2])).append(",")
                   .append(String.format("%.2f", v[3])).append(",")
                   .append(String.format("%.2f", v[1]+v[2]+v[3])).append("\n");
            }

            return buildCsvResponse(csv.toString(), "gstr3b_finsightai.csv");
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────
    private double parseD(String s) {
        if (s == null || s.isBlank()) return 0.0;
        try { return Double.parseDouble(s.replace(",", "")); } catch (Exception e) { return 0.0; }
    }

    private double round(double v) { return Math.round(v * 100.0) / 100.0; }

    private String cell(String v) {
        if (v == null) return "";
        return "\"" + v.replace("\"", "\"\"") + "\"";
    }

    private ResponseEntity<byte[]> buildCsvResponse(String csv, String filename) throws Exception {
        byte[] bytes = csv.getBytes("UTF-8");
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("text/csv; charset=UTF-8"));
        headers.setContentDispositionFormData("attachment", filename);
        headers.setContentLength(bytes.length);
        return ResponseEntity.ok().headers(headers).body(bytes);
    }
}
