// ===== Web Source Scraper - Main JavaScript =====

// DOM Elements
const urlInput = document.getElementById('urlInput');
const methodSelect = document.getElementById('methodSelect');
const formatHtmlCheckbox = document.getElementById('formatHtml');
const includeDoctypeCheckbox = document.getElementById('includeDoctype');
const scrapeBtn = document.getElementById('scrapeBtn');
const clearBtn = document.getElementById('clearBtn');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('errorMessage');
const successMessage = document.getElementById('successMessage');
const resultSection = document.getElementById('resultSection');
const resultTitle = document.getElementById('resultTitle');
const htmlOutput = document.getElementById('htmlOutput');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const newTabBtn = document.getElementById('newTabBtn');
const statusText = document.getElementById('statusText');
const sizeInfo = document.getElementById('sizeInfo');
const timeInfo = document.getElementById('timeInfo');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const toast = document.getElementById('toast');

// CORS Proxies - Multiple options for reliability
const CORS_PROXIES = [
    'https://api.allorigins.win/raw?url=',
    'https://corsproxy.io/?',
    'https://api.codetabs.com/v1/proxy?quest=',
    'https://proxy.cors.sh/'
];

// Current scraped data
let currentHtml = '';
let currentUrl = '';

// ===== Initialize =====
document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
    setupEventListeners();
    checkUrlFromClipboard();
});

// ===== Event Listeners =====
function setupEventListeners() {
    scrapeBtn.addEventListener('click', scrapeWebsite);
    clearBtn.addEventListener('click', clearAll);
    copyBtn.addEventListener('click', copyToClipboard);
    downloadBtn.addEventListener('click', downloadHtml);
    newTabBtn.addEventListener('click', openInNewTab);
    clearHistoryBtn.addEventListener('click', clearHistory);
    
    // Enter key to scrape
    urlInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            scrapeWebsite();
        }
    });

    // Real-time URL validation
    urlInput.addEventListener('input', validateUrl);
}

// ===== Check URL from clipboard on load =====
async function checkUrlFromClipboard() {
    try {
        const clipboardText = await navigator.clipboard.readText();
        if (isValidUrl(clipboardText)) {
            urlInput.value = clipboardText;
            showToast('URL dari clipboard terdeteksi!', 'success');
        }
    } catch (err) {
        // Clipboard access not available or denied
        console.log('Clipboard access not available');
    }
}

// ===== Main Scraping Function =====
async function scrapeWebsite() {
    const url = urlInput.value.trim();
    
    // Reset states
    hideAllMessages();
    resultSection.classList.add('hidden');
    
    // Validate URL
    if (!url) {
        showError('Mohon masukkan URL website!');
        urlInput.focus();
        return;
    }
    
    if (!isValidUrl(url)) {
        showError('URL tidak valid! Pastikan URL dimulai dengan http:// atau https://');
        urlInput.focus();
        return;
    }
    
    // Show loading
    showLoading(true);
    scrapeBtn.disabled = true;
    
    const startTime = Date.now();
    
    try {
        const html = await fetchHtml(url);
        const endTime = Date.now();
        
        currentHtml = html;
        currentUrl = url;
        
        // Process HTML
        const formattedHtml = processHtml(html);
        
        // Display results
        displayResults(formattedHtml, html.length, endTime - startTime, url);
        
        // Add to history
        addToHistory(url, html.length);
        
        showSuccess(`Berhasil mengambil source dari ${getDomain(url)}`);
        showLoading(false);
        scrapeBtn.disabled = false;
        
    } catch (error) {
        showLoading(false);
        scrapeBtn.disabled = false;
        showError(`Gagal mengambil source: ${error.message}. Coba gunakan metode lain atau URL lain.`);
        console.error('Scraping error:', error);
    }
}

// ===== Fetch HTML using CORS Proxy =====
async function fetchHtml(url) {
    const method = methodSelect.value;
    const formatHtml = formatHtmlCheckbox.checked;
    const includeDoctype = includeDoctypeCheckbox.checked;
    
    if (method === 'proxy') {
        // Try multiple proxies until one works
        for (const proxy of CORS_PROXIES) {
            try {
                const proxyUrl = proxy + encodeURIComponent(url);
                const response = await fetch(proxyUrl, {
                    method: 'GET',
                    headers: {
                        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                        'Accept-Language': 'en-US,en;q=0.5',
                    }
                });
                
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }
                
                let html = await response.text();
                
                // Add DOCTYPE if missing and requested
                if (includeDoctype && !html.toLowerCase().startsWith('<!doctype')) {
                    html = '<!DOCTYPE html>\n' + html;
                }
                
                return html;
            } catch (proxyError) {
                console.warn(`Proxy ${proxy} failed:`, proxyError);
                continue; // Try next proxy
            }
        }
        
        throw new Error('Semua proxy gagal. Coba metode langsung atau URL lain.');
    } else {
        // Direct fetch (likely to fail due to CORS)
        const response = await fetch(url, {
            method: 'GET',
            mode: 'cors',
            headers: {
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        return await response.text();
    }
}

// ===== Process HTML =====
function processHtml(html) {
    const formatHtml = formatHtmlCheckbox.checked;
    
    if (!formatHtml) {
        return html;
    }
    
    try {
        // Create a DOM parser
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        
        // Format the HTML
        const formatted = formatHtmlDocument(doc);
        
        return formatted;
    } catch (error) {
        console.warn('HTML formatting failed, returning raw HTML');
        return html;
    }
}

// ===== Format HTML Document =====
function formatHtmlDocument(doc) {
    let html = '';
    
    // Format DOCTYPE
    if (doc.documentElement) {
        // Get DOCTYPE if it exists
        const doctype = doc.doctype;
        if (doctype) {
            html += '<!DOCTYPE ' + doctype.name + 
                    (doctype.publicId ? ' PUBLIC "' + doctype.publicId + '"' : '') +
                    (doctype.systemId ? ' "' + doctype.systemId + '"' : '') + '>\n';
        }
        
        // Format the rest
        html += formatNode(doc.documentElement, 0);
    }
    
    return html;
}

// ===== Format Node Recursively =====
function formatNode(node, indent) {
    const spaces = '  '.repeat(indent);
    let result = '';
    
    if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim();
        if (text) {
            result = text;
        }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
        // Self-closing tags
        const selfClosing = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'];
        
        // Opening tag
        result += spaces + '<' + node.tagName.toLowerCase();
        
        // Attributes
        for (const attr of node.attributes) {
            result += ' ' + attr.name + '="' + escapeHtml(attr.value) + '"';
        }
        
        if (selfClosing.includes(node.tagName.toLowerCase())) {
            result += ' />\n';
        } else {
            result += '>\n';
            
            // Child nodes
            for (const child of node.childNodes) {
                result += formatNode(child, indent + 1);
            }
            
            // Closing tag
            result += spaces + '</' + node.tagName.toLowerCase() + '>\n';
        }
    }
    
    return result;
}

// ===== Escape HTML =====
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== Display Results =====
function displayResults(html, size, duration, url) {
    htmlOutput.textContent = html;
    resultTitle.textContent = `📄 Source HTML - ${getDomain(url)}`;
    statusText.textContent = `${formatNumber(size)} bytes`;
    sizeInfo.textContent = `Ukuran: ${formatBytes(size)}`;
    timeInfo.textContent = `Waktu: ${duration}ms`;
    
    // Re-highlight with Prism
    if (typeof Prism !== 'undefined') {
        Prism.highlightElement(htmlOutput);
    }
    
    resultSection.classList.remove('hidden');
    
    // Scroll to results
    resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ===== Copy to Clipboard =====
async function copyToClipboard() {
    try {
        await navigator.clipboard.writeText(currentHtml);
        showToast('Source HTML berhasil disalin!', 'success');
    } catch (error) {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = currentHtml;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('Source HTML berhasil disalin!', 'success');
    }
}

// ===== Download HTML =====
function downloadHtml() {
    const blob = new Blob([currentHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `source-${getDomain(currentUrl).replace(/\./g, '-')}-${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('File HTML berhasil diunduh!', 'success');
}

// ===== Open in New Tab =====
function openInNewTab() {
    const blob = new Blob([currentHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
}

// ===== Clear All =====
function clearAll() {
    urlInput.value = '';
    currentHtml = '';
    currentUrl = '';
    resultSection.classList.add('hidden');
    hideAllMessages();
    urlInput.focus();
}

// ===== URL Validation =====
function validateUrl() {
    const url = urlInput.value.trim();
    if (url && !isValidUrl(url)) {
        urlInput.style.borderColor = 'var(--error-color)';
    } else {
        urlInput.style.borderColor = '';
    }
}

// ===== Check if valid URL =====
function isValidUrl(string) {
    try {
        const url = new URL(string);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

// ===== Get Domain from URL =====
function getDomain(url) {
    try {
        return new URL(url).hostname;
    } catch (_) {
        return url;
    }
}

// ===== Format Number =====
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// ===== Format Bytes =====
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ===== Show Error =====
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    setTimeout(() => {
        errorMessage.classList.add('hidden');
    }, 8000);
}

// ===== Show Success =====
function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.classList.remove('hidden');
    setTimeout(() => {
        successMessage.classList.add('hidden');
    }, 5000);
}

// ===== Hide All Messages =====
function hideAllMessages() {
    errorMessage.classList.add('hidden');
    successMessage.classList.add('hidden');
}

// ===== Show/Hide Loading =====
function showLoading(show) {
    if (show) {
        loading.classList.remove('hidden');
    } else {
        loading.classList.add('hidden');
    }
}

// ===== Show Toast =====
function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = 'toast ' + type;
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// ===== History Management =====
function addToHistory(url, size) {
    let history = getHistory();
    
    // Check if URL already exists
    const existingIndex = history.findIndex(item => item.url === url);
    if (existingIndex !== -1) {
        history.splice(existingIndex, 1);
    }
    
    // Add new entry at the beginning
    history.unshift({
        url: url,
        size: size,
        timestamp: Date.now()
    });
    
    // Keep only last 20 entries
    history = history.slice(0, 20);
    
    // Save to localStorage
    localStorage.setItem('scraperHistory', JSON.stringify(history));
    
    // Update UI
    renderHistory();
}

// ===== Get History from localStorage =====
function getHistory() {
    try {
        return JSON.parse(localStorage.getItem('scraperHistory')) || [];
    } catch (_) {
        return [];
    }
}

// ===== Render History =====
function renderHistory() {
    const history = getHistory();
    
    if (history.length === 0) {
        historyList.innerHTML = '<p class="empty-history">Belum ada riwayat</p>';
        clearHistoryBtn.classList.add('hidden');
        return;
    }
    
    clearHistoryBtn.classList.remove('hidden');
    
    historyList.innerHTML = history.map((item, index) => `
        <div class="history-item" data-index="${index}" onclick="loadFromHistory(${index})">
            <span class="history-url" title="${escapeHtml(item.url)}">${escapeHtml(item.url)}</span>
            <span class="history-time">${formatTime(item.timestamp)}</span>
        </div>
    `).join('');
}

// ===== Load from History =====
function loadFromHistory(index) {
    const history = getHistory();
    if (history[index]) {
        urlInput.value = history[index].url;
        scrapeWebsite();
    }
}

// ===== Clear History =====
function clearHistory() {
    localStorage.removeItem('scraperHistory');
    renderHistory();
    showToast('Riwayat berhasil dihapus!', 'success');
}

// ===== Load History on init =====
function loadHistory() {
    renderHistory();
}

// ===== Make functions available globally =====
window.loadFromHistory = loadFromHistory;

// ===== Keyboard Shortcuts =====
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + Enter to scrape
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        scrapeWebsite();
    }
    
    // Ctrl/Cmd + C to copy (when result is visible)
    if ((e.ctrlKey || e.metaKey) && e.key === 'c' && !resultSection.classList.contains('hidden')) {
        if (window.getSelection().toString() === '') {
            e.preventDefault();
            copyToClipboard();
        }
    }
});

// ===== Service Worker Registration (Optional for PWA) =====
if ('serviceWorker' in navigator) {
    // Service worker can be added for offline functionality
    console.log('Service Worker support available');
}

