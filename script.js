/**
 * QR Secret Message - Core Logic
 * 
 * Features:
 * 1. SPA Navigation
 * 2. Demo Auth
 * 3. AES Encryption (CryptoJS)
 * 4. QR Code Generation (qrcodejs)
 * 5. QR Code Scanning (html5-qrcode)
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- State & Selectors ---
    const sections = ['loginSection', 'dashboardSection', 'createSection', 'scanSection', 'decryptSection'];
    const navHistory = [];
    let html5QrScanner = null;

    const get = (id) => document.getElementById(id);

    // --- Navigation Logic ---
    function showSection(sectionId, addToHistory = true) {
        sections.forEach(id => get(id).classList.add('hidden'));
        get(sectionId).classList.remove('hidden');

        // Back button visibility
        if (sectionId === 'loginSection' || sectionId === 'dashboardSection') {
            get('globalBackBtn').classList.add('hidden');
        } else {
            get('globalBackBtn').classList.remove('hidden');
        }

        if (addToHistory) navHistory.push(sectionId);

        // Stop scanner if leaving scan section
        if (sectionId !== 'scanSection') {
            stopScanner();
        }
    }

    async function stopScanner() {
        if (html5QrScanner) {
            try {
                await html5QrScanner.clear();
                console.log("Scanner cleared");
            } catch (err) {
                console.warn("Failed to clear scanner:", err);
            }
            html5QrScanner = null;
        }
    }

    get('globalBackBtn').addEventListener('click', () => {
        showSection('dashboardSection', false);
    });

    // --- Utils for Single-Use QR ---
    function isUsed(ciphertext) {
        const used = JSON.parse(localStorage.getItem('used_qrs') || '[]');
        return used.includes(ciphertext);
    }

    function markAsUsed(ciphertext) {
        const used = JSON.parse(localStorage.getItem('used_qrs') || '[]');
        if (!used.includes(ciphertext)) {
            used.push(ciphertext);
            localStorage.setItem('used_qrs', JSON.stringify(used));
        }
    }

    // --- Authentication Logic ---
    function checkAuth() {
        // CHECK DEEP LINK FIRST
        const hashData = window.location.hash.substring(1);
        if (hashData && hashData.length > 20) { // Simple check for probable base64 ciphertext
            if (isUsed(hashData)) {
                alert("This secret message has already been viewed and is no longer accessible.");
                window.location.hash = ''; // Clear the hash
            } else {
                get('cipherTextDisplay').value = hashData;
                get('decryptResultArea').classList.add('hidden');
                get('decryptError').classList.add('hidden');
                get('decryptKey').value = '';
                showSection('decryptSection');
                return; // Skip dashboard/login if deep linked
            }
        }

        const user = localStorage.getItem('qr_auth');
        if (user) {
            get('welcomeText').innerText = `Welcome, ${user}!`;
            showSection('dashboardSection');
        } else {
            showSection('loginSection');
        }
    }

    get('loginBtn').addEventListener('click', () => {
        const user = get('username').value.trim();
        const pass = get('password').value.trim();

        // Simple demo check
        if (user === 'demo' && pass === 'demo') {
            localStorage.setItem('qr_auth', user);
            get('loginError').classList.add('hidden');
            checkAuth();
        } else {
            get('loginError').classList.remove('hidden');
        }
    });

    get('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('qr_auth');
        showSection('loginSection');
    });

    // --- Dashboard Actions ---
    get('toCreateBtn').addEventListener('click', () => showSection('createSection'));
    get('toScanBtn').addEventListener('click', () => {
        showSection('scanSection');
        startScanner();
    });

    // --- Create Secret & QR Generation ---
    const qrcodeContainer = get('qrcode');
    let qrInstance = null;

    get('generateBtn').addEventListener('click', () => {
        const message = get('secretMessage').value.trim();
        const key = get('encryptKey').value.trim();

        if (!message || !key) {
            alert('Please enter both a message and a secret key.');
            return;
        }

        /**
         * STEP 1: AES Encryption
         */
        const encrypted = CryptoJS.AES.encrypt(message, key).toString();

        /**
         * STEP 2: URL-Based QR Code Generation
         * We create a full URL that points to the decrypt view via hash.
         * Example: http://192.168.29.107:3000/#U2FsdGVkX1...
         */
        const shareUrl = `${window.location.origin}${window.location.pathname}#${encrypted}`;

        qrcodeContainer.innerHTML = ''; // Clear old QR
        qrInstance = new QRCode(qrcodeContainer, {
            text: shareUrl,
            width: 256,
            height: 256,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        get('qrResult').classList.remove('hidden');
    });

    get('downloadBtn').addEventListener('click', () => {
        const img = qrcodeContainer.querySelector('img');
        if (img) {
            const link = document.createElement('a');
            link.download = 'secret-qr.png';
            link.href = img.src;
            link.click();
        } else {
            // Fallback for canvas if img isn't ready
            const canvas = qrcodeContainer.querySelector('canvas');
            if (canvas) {
                const link = document.createElement('a');
                link.download = 'secret-qr.png';
                link.href = canvas.toDataURL("image/png");
                link.click();
            }
        }
    });

    get('copyBtn').addEventListener('click', () => {
        const message = get('secretMessage').value.trim();
        const key = get('encryptKey').value.trim();
        if (message && key) {
            const encrypted = CryptoJS.AES.encrypt(message, key).toString();
            /**
             * For copying, we share the full URL as well.
             */
            const shareUrl = `${window.location.origin}${window.location.pathname}#${encrypted}`;
            navigator.clipboard.writeText(shareUrl).then(() => {
                const originalText = get('copyBtn').innerText;
                get('copyBtn').innerText = "Link Copied!";
                setTimeout(() => get('copyBtn').innerText = originalText, 2000);
            });
        }
    });

    // --- QR Scanning Logic ---
    function handleScannedText(decodedText) {
        // Extract ciphertext if it's a full URL
        let ciphertext = decodedText;
        if (ciphertext.includes('#')) {
            ciphertext = ciphertext.split('#')[1];
        }

        if (isUsed(ciphertext)) {
            get('scanStatus').innerText = "This QR code has already been used and cannot be viewed again.";
            get('scanStatus').classList.remove('hidden');
            get('scanStatus').className = "status-msg status-error";
            return false;
        }

        get('cipherTextDisplay').value = ciphertext;
        get('decryptResultArea').classList.add('hidden');
        get('decryptError').classList.add('hidden');
        get('decryptKey').value = '';
        get('scanStatus').classList.add('hidden');
        showSection('decryptSection');
        return true;
    }

    get('selectImageBtn').addEventListener('click', () => {
        get('qrFileInput').click();
    });

    get('qrFileInput').addEventListener('change', e => {
        if (e.target.files.length === 0) return;

        const imageFile = e.target.files[0];
        const html5QrCode = new Html5Qrcode("reader");

        get('scanStatus').innerText = "Scanning image...";
        get('scanStatus').classList.remove('hidden');
        get('scanStatus').className = "status-msg";

        html5QrCode.scanFile(imageFile, true)
            .then(decodedText => {
                console.log(`Image scan success: ${decodedText}`);
                handleScannedText(decodedText);
            })
            .catch(err => {
                console.error(`Image scan error: ${err}`);
                get('scanStatus').innerText = "Could not find QR code in image.";
                get('scanStatus').classList.remove('hidden');
                get('scanStatus').className = "status-msg status-error";
            });
    });

    async function startScanner() {
        // Ensure old scanner is gone
        await stopScanner();

        const onScanSuccess = (decodedText, decodedResult) => {
            console.log(`Scan successful: ${decodedText}`);

            // Redirect to Decrypt view with scanned data
            if (handleScannedText(decodedText)) {
                // Vibrate if supported
                if (navigator.vibrate) navigator.vibrate(200);
            }
        };

        const onScanFailure = (error) => {
            // Silently ignore failures to keep UI clean
        };

        try {
            html5QrScanner = new Html5QrcodeScanner(
                "reader",
                { fps: 10, qrbox: { width: 250, height: 250 } },
                /* verbose= */ false
            );
            html5QrScanner.render(onScanSuccess, onScanFailure);
        } catch (err) {
            console.error("Error starting scanner:", err);
            get('scanStatus').innerText = "Camera access denied or error.";
            get('scanStatus').classList.remove('hidden');
            get('scanStatus').className = "status-msg status-error";
        }
    }

    // --- Decryption Logic ---
    get('decryptBtn').addEventListener('click', () => {
        const ciphertext = get('cipherTextDisplay').value.trim();
        const key = get('decryptKey').value.trim();

        if (!key) {
            alert('Please enter the secret key.');
            return;
        }

        try {
            /**
             * STEP 3: AES Decryption
             * If the key is wrong or data is corrupted, CryptoJS might throw 
             * or return empty bytes.
             */
            const bytes = CryptoJS.AES.decrypt(ciphertext, key);
            const originalText = bytes.toString(CryptoJS.enc.Utf8);

            if (originalText) {
                // SUCCESS
                markAsUsed(ciphertext);
                get('originalMessage').innerText = originalText;
                get('decryptResultArea').classList.remove('hidden');
                get('decryptError').classList.add('hidden');
                
                // Disable decrypt button temporarily indicating single use lock
                get('decryptBtn').disabled = true;
                get('decryptBtn').innerText = "Message Unlocked (Single Use)";
                setTimeout(() => {
                    get('decryptBtn').disabled = false;
                    get('decryptBtn').innerText = "Unlock Secret";
                }, 3000);
            } else {
                // WRONG KEY
                throw new Error('Invalid key');
            }
        } catch (e) {
            get('decryptError').classList.remove('hidden');
            get('decryptResultArea').classList.add('hidden');
        }
    });

    // Initialize
    checkAuth();
});
