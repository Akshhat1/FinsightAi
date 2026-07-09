package com.finsightai.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "bills")
public class Bill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String filename;

    @Column(columnDefinition = "TEXT")
    private String extractedText;

    private String category;
    private String amount;

    // ── Feature 1: Rich NLP fields ───────────────────────────────────────────
    private String vendor;
    private String taxAmount;
    private Boolean isTaxDeductible = false;

    @Column(columnDefinition = "TEXT")
    private String aiSummary;

    private Double confidence;

    // ── Feature 2: ML Anomaly Detection ──────────────────────────────────────
    private Boolean isAnomaly = false;
    private String anomalyReason;

    // ── Feature 3: GST Compliance (India — UP default state) ─────────────────
    private String gstNumber;       // Vendor GSTIN e.g. 09ABCDE1234F1Z5
    private Integer gstSlab;        // 0, 5, 12, 18 or 28
    private String hsnCode;         // HSN/SAC code
    private String cgst;            // Central GST amount
    private String sgst;            // State GST amount (UP)
    private String igst;            // Integrated GST (inter-state)
    private Boolean isIntraState = true;  // UP → UP = intra-state default
    private String taxableAmount;   // Amount before GST

    private LocalDateTime uploadDate;

    public Bill() { this.uploadDate = LocalDateTime.now(); }

    public Bill(String filename, String extractedText, String category, String amount) {
        this.filename = filename;
        this.extractedText = extractedText;
        this.category = category;
        this.amount = amount;
        this.uploadDate = LocalDateTime.now();
    }

    // ── Getters & Setters ─────────────────────────────────────────────────────

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getFilename() { return filename; }
    public void setFilename(String filename) { this.filename = filename; }

    public String getExtractedText() { return extractedText; }
    public void setExtractedText(String extractedText) { this.extractedText = extractedText; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getAmount() { return amount; }
    public void setAmount(String amount) { this.amount = amount; }

    public String getVendor() { return vendor; }
    public void setVendor(String vendor) { this.vendor = vendor; }

    public String getTaxAmount() { return taxAmount; }
    public void setTaxAmount(String taxAmount) { this.taxAmount = taxAmount; }

    public Boolean getIsTaxDeductible() { return isTaxDeductible; }
    public void setIsTaxDeductible(Boolean isTaxDeductible) { this.isTaxDeductible = isTaxDeductible; }

    public String getAiSummary() { return aiSummary; }
    public void setAiSummary(String aiSummary) { this.aiSummary = aiSummary; }

    public Double getConfidence() { return confidence; }
    public void setConfidence(Double confidence) { this.confidence = confidence; }

    public Boolean getIsAnomaly() { return isAnomaly; }
    public void setIsAnomaly(Boolean isAnomaly) { this.isAnomaly = isAnomaly; }

    public String getAnomalyReason() { return anomalyReason; }
    public void setAnomalyReason(String anomalyReason) { this.anomalyReason = anomalyReason; }

    public String getGstNumber() { return gstNumber; }
    public void setGstNumber(String gstNumber) { this.gstNumber = gstNumber; }

    public Integer getGstSlab() { return gstSlab; }
    public void setGstSlab(Integer gstSlab) { this.gstSlab = gstSlab; }

    public String getHsnCode() { return hsnCode; }
    public void setHsnCode(String hsnCode) { this.hsnCode = hsnCode; }

    public String getCgst() { return cgst; }
    public void setCgst(String cgst) { this.cgst = cgst; }

    public String getSgst() { return sgst; }
    public void setSgst(String sgst) { this.sgst = sgst; }

    public String getIgst() { return igst; }
    public void setIgst(String igst) { this.igst = igst; }

    public Boolean getIsIntraState() { return isIntraState; }
    public void setIsIntraState(Boolean isIntraState) { this.isIntraState = isIntraState; }

    public String getTaxableAmount() { return taxableAmount; }
    public void setTaxableAmount(String taxableAmount) { this.taxableAmount = taxableAmount; }

    public LocalDateTime getUploadDate() { return uploadDate; }
    public void setUploadDate(LocalDateTime uploadDate) { this.uploadDate = uploadDate; }
}
