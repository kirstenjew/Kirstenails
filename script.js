document.addEventListener("DOMContentLoaded", () => {
    // --- 1. MULTI-STEP FORM NAVIGATION ---
    const step1 = document.getElementById("step1");
    const step2 = document.getElementById("step2");
    const step1Indicator = document.getElementById("step1Indicator");
    const step2Indicator = document.getElementById("step2Indicator");
    const nextStepBtn = document.getElementById("nextStepBtn");
    const prevStepBtn = document.getElementById("prevStepBtn");
    const bookingForm = document.getElementById("bookingForm");

    if (nextStepBtn && prevStepBtn) {
        nextStepBtn.addEventListener("click", () => {
            const name = document.getElementById("name").value;
            const phone = document.getElementById("phone").value;
            const address = document.getElementById("address").value;
            const date = document.getElementById("date").value;
            const time = document.getElementById("time").value;

            if (!name || !phone || !address || !date || !time) {
                alert("Please fill in all required fields in Step 1.");
                return;
            }

            step1.classList.add("hidden");
            step2.classList.remove("hidden");
            step1Indicator.classList.remove("active");
            step2Indicator.classList.add("active");
        });

        prevStepBtn.addEventListener("click", () => {
            step2.classList.add("hidden");
            step1.classList.remove("hidden");
            step2Indicator.classList.remove("active");
            step1Indicator.classList.add("active");
        });
    }

    // Pre-select service from URL parameters (e.g. from Home page cards)
    const urlParams = new URLSearchParams(window.location.search);
    const preselectedService = urlParams.get("service");
    const serviceSelect = document.getElementById("service");
    if (preselectedService && serviceSelect) {
        serviceSelect.value = preselectedService;
    }

    // --- 2. FORM SUBMISSION & STORAGE ---
    if (bookingForm) {
        bookingForm.addEventListener("submit", (e) => {
            e.preventDefault();

            const selectedServiceOpt = serviceSelect.options[serviceSelect.selectedIndex];
            const basePrice = parseFloat(selectedServiceOpt.getAttribute("data-price") || "0");

            const checkedAddons = Array.from(document.querySelectorAll('input[name="addons"]:checked'));
            const addonsList = checkedAddons.map(cb => cb.value);
            const addonsCost = checkedAddons.reduce((acc, cb) => acc + parseFloat(cb.getAttribute("data-price") || "0"), 0);

            const transpoFee = parseFloat(document.getElementById("transpoFee").value || "0");
            const totalPrice = basePrice + addonsCost + transpoFee;

            const fileInput = document.getElementById("inspoImage");
            let inspoImageBase64 = "";

            const processAndSave = () => {
                const newBooking = {
                    id: Date.now(),
                    name: document.getElementById("name").value,
                    phone: document.getElementById("phone").value,
                    address: document.getElementById("address").value,
                    date: document.getElementById("date").value,
                    time: document.getElementById("time").value,
                    service: serviceSelect.value,
                    length: document.getElementById("length").value,
                    addons: addonsList,
                    transpoFee: transpoFee,
                    notes: document.getElementById("notes").value,
                    totalPrice: totalPrice,
                    status: "Confirmed",
                    inspoImage: inspoImageBase64
                };

                const existingBookings = JSON.parse(localStorage.getItem("kirstenails_bookings") || "[]");
                existingBookings.push(newBooking);
                localStorage.setItem("kirstenails_bookings", JSON.stringify(existingBookings));
                localStorage.setItem("kirstenails_latest", JSON.stringify(newBooking));

                window.location.href = "confirmation.html";
            };

            if (fileInput && fileInput.files[0]) {
                const reader = new FileReader();
                reader.onload = function(evt) {
                    inspoImageBase64 = evt.target.result;
                    processAndSave();
                };
                reader.readAsDataURL(fileInput.files[0]);
            } else {
                processAndSave();
            }
        });
    }

    // --- 3. CONFIRMATION PAGE RECEIPT ---
    const receiptBox = document.getElementById("receiptDetails");
    if (receiptBox) {
        const latestBooking = JSON.parse(localStorage.getItem("kirstenails_latest"));
        if (latestBooking) {
            receiptBox.innerHTML = `
                <p><strong>Name:</strong> ${latestBooking.name}</p>
                <p><strong>Contact:</strong> ${latestBooking.phone}</p>
                <p><strong>Address:</strong> ${latestBooking.address}</p>
                <p><strong>Date & Time:</strong> ${latestBooking.date} at ${latestBooking.time}</p>
                <p><strong>Service:</strong> ${latestBooking.service} (${latestBooking.length})</p>
                <p><strong>Add-ons:</strong> ${latestBooking.addons.length ? latestBooking.addons.join(", ") : "None"}</p>
                <p><strong>Transportation Fee:</strong> ₱${latestBooking.transpoFee}</p>
                <p><strong>Estimated Total:</strong> ₱${latestBooking.totalPrice}</p>
                ${latestBooking.notes ? `<p><strong>Notes:</strong> ${latestBooking.notes}</p>` : ''}
                ${latestBooking.inspoImage ? `<div><strong>Inspiration Image:</strong><br><img src="${latestBooking.inspoImage}" class="inspo-preview"></div>` : ''}
            `;
        } else {
            receiptBox.innerHTML = "<p>No booking details found.</p>";
        }
    }

    // --- 4. ADMIN DASHBOARD MANAGEMENT ---
    const loginOverlay = document.getElementById("loginOverlay");
    const adminContent = document.getElementById("adminContent");
    const loginBtn = document.getElementById("loginBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const adminPin = document.getElementById("adminPin");
    const loginError = document.getElementById("loginError");

    if (loginOverlay) {
        loginBtn.addEventListener("click", () => {
            if (adminPin.value === "1234") {
                loginOverlay.classList.add("hidden");
                adminContent.classList.remove("hidden");
                logoutBtn.classList.remove("hidden");
                renderAdminTable();
            } else {
                loginError.classList.remove("hidden");
            }
        });

        logoutBtn.addEventListener("click", () => {
            adminContent.classList.add("hidden");
            logoutBtn.classList.add("hidden");
            loginOverlay.classList.remove("hidden");
            adminPin.value = "";
        });

        document.getElementById("searchInput").addEventListener("input", renderAdminTable);
        document.getElementById("statusFilter").addEventListener("change", renderAdminTable);
        document.getElementById("clearAllBtn").addEventListener("click", () => {
            if (confirm("Are you sure you want to delete ALL booking data?")) {
                localStorage.removeItem("kirstenails_bookings");
                renderAdminTable();
            }
        });
    }

    function renderAdminTable() {
        const bookings = JSON.parse(localStorage.getItem("kirstenails_bookings") || "[]");
        const tbody = document.getElementById("adminTableBody");
        const search = document.getElementById("searchInput").value.toLowerCase();
        const filter = document.getElementById("statusFilter").value;

        tbody.innerHTML = "";

        let totalRevenue = 0;
        let todayCount = 0;
        let declinedCount = 0;
        const todayStr = new Date().toISOString().split("T")[0];

        bookings.forEach((b) => {
            if (b.status === "Confirmed") totalRevenue += b.totalPrice;
            if (b.date === todayStr) todayCount++;
            if (b.status === "Declined" || b.status === "Cancelled") declinedCount++;

            const matchesSearch = b.name.toLowerCase().includes(search) || b.phone.includes(search);
            const matchesFilter = filter === "all" || b.status === filter;

            if (matchesSearch && matchesFilter) {
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td>${b.date}<br><small>${b.time}</small></td>
                    <td><strong>${b.name}</strong></td>
                    <td>${b.phone}</td>
                    <td>${b.address}</td>
                    <td>${b.service}<br><small>(${b.length})</small></td>
                    <td>${b.addons.join(", ") || "-"}</td>
                    <td>₱${b.transpoFee}</td>
                    <td>${b.inspoImage ? `<img src="${b.inspoImage}" class="admin-inspo-thumb">` : "None"}</td>
                    <td><strong>₱${b.totalPrice}</strong></td>
                    <td><span class="status-badge status-${b.status.toLowerCase()}">${b.status}</span></td>
                    <td>
                        <button class="btn-action-confirm" onclick="updateStatus(${b.id}, 'Confirmed')">✓</button>
                        <button class="btn-action-cancel" onclick="updateStatus(${b.id}, 'Declined')">✗</button>
                        <button class="btn-action-delete" onclick="deleteBooking(${b.id})">🗑️</button>
                    </td>
                `;
                tbody.appendChild(tr);
            }
        });

        document.getElementById("totalBookingsCount").innerText = bookings.length;
        document.getElementById("todayBookingsCount").innerText = todayCount;
        document.getElementById("declinedCount").innerText = declinedCount;
        document.getElementById("estimatedRevenue").innerText = `₱${totalRevenue}`;
    }

    window.updateStatus = function(id, newStatus) {
        let bookings = JSON.parse(localStorage.getItem("kirstenails_bookings") || "[]");
        bookings = bookings.map(b => b.id === id ? { ...b, status: newStatus } : b);
        localStorage.setItem("kirstenails_bookings", JSON.stringify(bookings));
        renderAdminTable();
    };

    window.deleteBooking = function(id) {
        if (confirm("Delete this booking item?")) {
            let bookings = JSON.parse(localStorage.getItem("kirstenails_bookings") || "[]");
            bookings = bookings.filter(b => b.id !== id);
            localStorage.setItem("kirstenails_bookings", JSON.stringify(bookings));
            renderAdminTable();
        }
    };
});