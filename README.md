# FinsightAI — Full-Stack AI-Powered Bookkeeping & Tax Suite

FinsightAI is an intelligent, full-stack bookkeeping and financial analysis assistant designed to automate document parsing, invoice auditing, and transaction tracking. The system integrates a modern web dashboard, a robust enterprise Java backend, and a specialized Python-based OCR (Optical Character Recognition) pipeline to streamline bookkeeping for individuals and businesses.

---

## 🛠️ Repository Architecture

The project is organized into three distinct sub-modules:

```
FinsightAI-FullStack/
├── frontend/             # Next.js Frontend (React, TypeScript, TailwindCSS)
├── java-backend/         # Spring Boot Backend (Java, REST APIs, Database)
└── ocr-engine/           # Python OCR Engine (Tesseract OCR, Document Parsing)
```

### 1. Frontend (`/frontend`)
A sleek, responsive, and data-rich Next.js dashboard equipped with:
*   **Secure Authentication:** User sign-in/sign-out flow connected to the Java security APIs.
*   **Upload Zone:** Drag-and-drop file uploader for invoices, receipts, and bills.
*   **Spend Charting:** Interactive visualizations using Recharts to display expense categories, monthly spending, and tax optimization forecasts.
*   **Predictive Alerts:** UI components that display predictive budgeting and tax-saving advice.
*   **Transactions Table:** Interactive grid listing all parsed transactions with status trackers.

### 2. Java Backend (`/java-backend`)
An enterprise-grade Spring Boot application that manages business logic, security, and integrations:
*   **REST APIs:** Endpoints for user authentication, transaction management, and dashboard analytics.
*   **Twilio WhatsApp Integration:** Sends automated alerts and notifications to users' WhatsApp numbers regarding budget limits or tax saving tips.
*   **Orchestration:** Interfaces with the OCR engine to trigger document scanning and store the results in the database.
*   **Database Management:** Structured storage of transactional data, users, and parsed document metadata.

### 3. OCR Engine (`/ocr-engine`)
A Python script that handles document analysis:
*   **Text Extraction:** Utilizes Tesseract OCR to scan uploaded bill/invoice images.
*   **Parser Pipeline:** Extracts structured information from raw text:
    *   Vendor Name
    *   Transaction Date
    *   Subtotal, Taxes, and Grand Total
    *   Category classification

---

## 🔄 System Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as Next.js Frontend
    participant BE as Spring Boot Backend
    participant OCR as Python OCR Engine
    participant DB as Database
    participant WA as Twilio WhatsApp

    User->>FE: Upload Invoice / Bill Image
    FE->>BE: POST /api/transactions/upload (multipart)
    BE->>OCR: Trigger OCR Parsing (Image Path/Bytes)
    OCR->>OCR: Run Tesseract & Parse Structured Data
    OCR-->>BE: Return JSON (Vendor, Date, Total, Tax)
    BE->>DB: Save Parsed Transaction
    BE->>FE: Return Structured Invoice Data
    FE-->>User: Display transaction in dashboard table
    BE->>WA: Send receipt confirmation alert via WhatsApp
```

---

## 🚀 Getting Started

### 📋 Prerequisites
*   **Node.js** (v18+) & npm/pnpm
*   **Java JDK 17+** & Maven
*   **Python 3.10+**
*   **Tesseract OCR** installed on your operating system.

---

### 💻 Running the Components

#### 1. Running the Next.js Frontend
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

#### 2. Running the Java Spring Boot Backend
1. Navigate to the backend directory:
   ```bash
   cd java-backend
   ```
2. Build the project:
   ```bash
   mvn clean install
   ```
3. Run the application:
   ```bash
   ./mvnw spring-boot:run
   ```
   *(Alternatively, run `run_backend.bat` if on Windows.)*

#### 3. Running the Python OCR Engine
1. Navigate to the OCR directory:
   ```bash
   cd ocr-engine
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the engine:
   ```bash
   python main.py
   ```

---

## 📝 Technologies Used
*   **Frontend:** Next.js (App Router), React, Tailwind CSS, Lucide React, Radix UI Components, Recharts, TypeScript.
*   **Backend:** Java, Spring Boot, Spring Security, Maven, Twilio API.
*   **AI/OCR:** Python, Tesseract OCR, Regular Expressions (for parsing data).
