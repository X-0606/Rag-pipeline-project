const BACKEND_URL = "http://127.0.0.1:3000/api";
const TOKEN_KEY = "doc_rag_token";
const USER_KEY = "doc_rag_user";

const state = {
    token: localStorage.getItem(TOKEN_KEY),
    user: readStoredUser(),
    authMode: "login",
    documents: [],
    activeDocumentId: getDocumentIdFromHash(),
};

const authView = document.getElementById("authView");
const appView = document.getElementById("appView");
const showLoginBtn = document.getElementById("showLoginBtn");
const showRegisterBtn = document.getElementById("showRegisterBtn");
const authForm = document.getElementById("authForm");
const usernameInput = document.getElementById("usernameInput");
const emailInput = document.getElementById("emailInput");
const passwordInput = document.getElementById("passwordInput");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authStatus = document.getElementById("authStatus");
const userLabel = document.getElementById("userLabel");
const logoutBtn = document.getElementById("logoutBtn");

const uploadForm = document.getElementById("uploadForm");
const uploadStatus = document.getElementById("uploadStatus");
const uploadBtn = document.getElementById("uploadBtn");
const refreshDocsBtn = document.getElementById("refreshDocsBtn");
const documentsList = document.getElementById("documentsList");

const activeDocumentTitle = document.getElementById("activeDocumentTitle");
const activeDocumentMeta = document.getElementById("activeDocumentMeta");
const askForm = document.getElementById("askForm");
const queryInput = document.getElementById("queryInput");
const askBtn = document.getElementById("askBtn");
const answerOutput = document.getElementById("answerOutput");

function readStoredUser() {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY));
    } catch {
        return null;
    }
}

function getDocumentIdFromHash() {
    const match = window.location.hash.match(/^#\/chat\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
}

function setStatus(element, message, type = "") {
    element.textContent = message;
    element.className = type ? `status-message ${type}` : "status-message";
}

async function readResponse(response) {
    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        return response.json();
    }

    const text = await response.text();
    return { message: text, error: text, err: text };
}

async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});

    if (state.token) {
        headers.set("Authorization", `Bearer ${state.token}`);
    }

    const response = await fetch(`${BACKEND_URL}${path}`, {
        ...options,
        headers,
    });
    const data = await readResponse(response);

    if (response.status === 401 || response.status === 403) {
        logout("Please login again.");
        throw new Error(data.err || data.error || "Authentication failed");
    }

    if (!response.ok) {
        throw new Error(data.err || data.error || data.message || "Request failed");
    }

    return data;
}

function setAuthMode(mode) {
    state.authMode = mode;
    const isRegister = mode === "register";

    usernameInput.hidden = !isRegister;
    usernameInput.required = isRegister;
    passwordInput.autocomplete = isRegister ? "new-password" : "current-password";
    authSubmitBtn.textContent = isRegister ? "Create Account" : "Login";
    showLoginBtn.classList.toggle("active", !isRegister);
    showRegisterBtn.classList.toggle("active", isRegister);
    setStatus(authStatus, "");
}

function renderShell() {
    const isLoggedIn = Boolean(state.token);

    authView.classList.toggle("hidden", isLoggedIn);
    appView.classList.toggle("hidden", !isLoggedIn);

    if (isLoggedIn) {
        userLabel.textContent = state.user?.name ? `Signed in as ${state.user.name}` : "Signed in";
        loadDocuments();
    }
}

function renderDocuments() {
    documentsList.innerHTML = "";

    if (state.documents.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "No PDFs uploaded yet.";
        documentsList.appendChild(empty);
        setActiveDocument(null);
        return;
    }

    if (!state.documents.some((doc) => doc.id === state.activeDocumentId)) {
        state.activeDocumentId = state.documents[0].id;
        window.location.hash = `/chat/${encodeURIComponent(state.activeDocumentId)}`;
    }

    state.documents.forEach((doc) => {
        const row = document.createElement("div");
        row.className = "document-row";
        row.classList.toggle("active", doc.id === state.activeDocumentId);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "document-item";
        button.textContent = doc.filename;
        button.title = doc.filename;
        button.addEventListener("click", () => {
            state.activeDocumentId = doc.id;
            window.location.hash = `/chat/${encodeURIComponent(doc.id)}`;
            renderDocuments();
            setActiveDocument(doc);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "delete-document-btn";
        deleteBtn.textContent = "Delete";
        deleteBtn.setAttribute("aria-label", `Delete ${doc.filename}`);
        deleteBtn.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteDocument(doc);
        });

        row.appendChild(button);
        row.appendChild(deleteBtn);
        documentsList.appendChild(row);
    });

    setActiveDocument(state.documents.find((doc) => doc.id === state.activeDocumentId));
}

function setActiveDocument(doc) {
    const hasDocument = Boolean(doc);

    activeDocumentTitle.textContent = hasDocument ? doc.filename : "Select a document";
    activeDocumentMeta.textContent = hasDocument
        ? "Questions will search only this PDF."
        : "Choose a PDF from your document list to start asking questions.";
    queryInput.disabled = !hasDocument;
    askBtn.disabled = !hasDocument;

    if (!hasDocument) {
        answerOutput.textContent = "No document selected.";
        answerOutput.className = "answer-box answer-placeholder";
        return;
    }

    answerOutput.textContent = "Ready for your question.";
    answerOutput.className = "answer-box";
}

async function loadDocuments() {
    try {
        const data = await apiFetch("/my-documents");
        state.documents = data.result || [];
        renderDocuments();
    } catch (error) {
        documentsList.innerHTML = `<div class="empty-state error-text">${error.message}</div>`;
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    setStatus(authStatus, "Working...", "processing");
    authSubmitBtn.disabled = true;

    const payload = {
        email: emailInput.value.trim(),
        password: passwordInput.value,
    };

    if (state.authMode === "register") {
        payload.username = usernameInput.value.trim();
    }

    try {
        const data = await apiFetch(state.authMode === "register" ? "/register" : "/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        state.token = data.token;
        state.user = data.user;
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        authForm.reset();
        renderShell();
    } catch (error) {
        setStatus(authStatus, error.message, "error");
    } finally {
        authSubmitBtn.disabled = false;
    }
}

async function handleUpload(event) {
    event.preventDefault();

    const fileInput = document.getElementById("pdfFile");
    const file = fileInput.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("pdfFile", file);

    setStatus(uploadStatus, "Extracting text and creating embeddings...", "processing");
    uploadBtn.disabled = true;

    try {
        const data = await apiFetch("/upload", {
            method: "POST",
            body: formData,
        });

        uploadForm.reset();
        setStatus(uploadStatus, data.message || "PDF uploaded.", "success");
        await loadDocuments();

        if (data.document?.id) {
            state.activeDocumentId = data.document.id;
            window.location.hash = `/chat/${encodeURIComponent(data.document.id)}`;
            renderDocuments();
        }
    } catch (error) {
        setStatus(uploadStatus, error.message, "error");
    } finally {
        uploadBtn.disabled = false;
    }
}

async function deleteDocument(doc) {
    const shouldDelete = window.confirm(`Delete "${doc.filename}"?`);
    if (!shouldDelete) return;

    try {
        await apiFetch("/delete",{
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                document_id: doc.id,
            }),
        });

        setStatus(uploadStatus, `"${doc.filename}" deleted.`, "success");

        if (state.activeDocumentId === doc.id) {
            state.activeDocumentId = null;
            window.location.hash = "";
        }

        await loadDocuments();
    } catch (error) {
        setStatus(uploadStatus, error.message, "error");
    }
}

async function handleAsk(event) {
    event.preventDefault();

    const query = queryInput.value.trim();
    if (!query || !state.activeDocumentId) return;

    answerOutput.textContent = "Searching this document and generating an answer...";
    answerOutput.className = "answer-box processing-text";
    askBtn.disabled = true;

    try {
        const data = await apiFetch("/query", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                query,
                document_id: state.activeDocumentId,
            }),
        });

        answerOutput.textContent = data.answer || "No answer returned.";
        answerOutput.className = "answer-box final-answer";
        queryInput.value = "";
    } catch (error) {
        answerOutput.textContent = error.message;
        answerOutput.className = "answer-box error-text";
    } finally {
        askBtn.disabled = false;
    }
}

function logout(message = "") {
    state.token = null;
    state.user = null;
    state.documents = [];
    state.activeDocumentId = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.hash = "";
    renderShell();

    if (message) {
        setStatus(authStatus, message, "error");
    }
}

showLoginBtn.addEventListener("click", () => setAuthMode("login"));
showRegisterBtn.addEventListener("click", () => setAuthMode("register"));
authForm.addEventListener("submit", handleAuthSubmit);
logoutBtn.addEventListener("click", () => logout());
uploadForm.addEventListener("submit", handleUpload);
refreshDocsBtn.addEventListener("click", loadDocuments);
askForm.addEventListener("submit", handleAsk);

window.addEventListener("hashchange", () => {
    state.activeDocumentId = getDocumentIdFromHash();
    renderDocuments();
});

setAuthMode("login");
renderShell();
