// main.js - Pure Logic

const BACKEND_URL = 'http://127.0.0.1:3000/api';

// 1. Grab all the HTML elements we need to control
const uploadForm = document.getElementById('uploadForm');
const uploadStatus = document.getElementById('uploadStatus');
const uploadBtn = document.getElementById('uploadBtn');

const askForm = document.getElementById('askForm');
const queryInput = document.getElementById('queryInput');
const askBtn = document.getElementById('askBtn');
const answerOutput = document.getElementById('answerOutput');

// 2. Handle the PDF Upload Route
uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const fileInput = document.getElementById('pdfFile');
    if (!fileInput.files[0]) return;

    const formData = new FormData();
    formData.append('pdfFile', fileInput.files[0]);

    uploadStatus.textContent = "Extracting text and calculating embeddings... Please wait.";
    uploadStatus.className = "status-message processing";
    uploadBtn.disabled = true;

    try {
        const response = await fetch(`${BACKEND_URL}/upload`, {
            method: 'POST',
            body: formData,
            credentials: "include",
        });

        const data = await response.json();

        if (response.ok) {
            uploadStatus.textContent = "✅ " + data.message;
            uploadStatus.className = "status-message success";
            
            // Unlock the query input now that text is stored in RAM
            queryInput.disabled = false;
            askBtn.disabled = false;
            answerOutput.textContent = "Awaiting your question...";
            answerOutput.className = "";
        } else {
            throw new Error(data.message || "Upload failed");
        }
    } catch (error) {
        uploadStatus.textContent = "❌ Error: " + error.message;
        uploadStatus.className = "status-message error";
        uploadBtn.disabled = false;
    }
});

// 3. Handle the Ask Question Route
askForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const query = queryInput.value.trim();
    if (!query) return;

    answerOutput.textContent = "Searching vectors and waiting for LLM response...";
    answerOutput.className = "processing-text";
    askBtn.disabled = true;

    try {
        const response = await fetch(`${BACKEND_URL}/query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: query }),
            credentials: "include",
        });

        const data = await response.json();

        if (response.ok) {
            answerOutput.textContent = data.answer;
            answerOutput.className = "final-answer";
        } else {
            throw new Error(data.error || "Failed to fetch answer");
        }
    } catch (error) {
        answerOutput.textContent = "❌ Error: " + error.message;
        answerOutput.className = "error-text";
    } finally {
        askBtn.disabled = false;
    }
});