/**
 * app.js — CHCN Store Frontend
 * Vanilla JavaScript thuần, Fetch API, không dùng bất kỳ thư viện nào
 *
 * Chức năng:
 *  - CRUD sản phẩm qua Fetch API (GET, POST, PUT, DELETE)
 *  - Load danh mục động vào <select>
 *  - Tìm kiếm client-side (REQ-04): lọc trên mảng đã tải về
 *  - Hiển thị tổng giá trị kho (REQ-03): lấy từ API
 *  - try-catch bắt lỗi tất cả fetch call
 *  - Toast notification thay vì alert
 */

// ─── 1. CẤU HÌNH ─────────────────────────────────────────────────────────────
const API_BASE = "http://localhost:5198/api"; // Port khớp với launchSettings.json

// ─── 2. STATE — Dữ liệu toàn cục ─────────────────────────────────────────────
let allProducts = [];       // Mảng lưu TẤT CẢ sản phẩm đã tải từ API
let categories  = [];       // Mảng lưu danh mục đã tải
let isEditing   = false;    // Đang thêm mới hay cập nhật?

// ─── 3. DOM ELEMENTS ──────────────────────────────────────────────────────────
const searchInput       = document.getElementById("searchInput");
const productTableBody  = document.getElementById("productTableBody");
const modalOverlay      = document.getElementById("modalOverlay");
const modalTitle        = document.getElementById("modalTitle");
const productForm       = document.getElementById("productForm");
const inventoryValue    = document.getElementById("inventoryValue");
const statusText        = document.getElementById("statusText");
const categorySelect    = document.getElementById("productCategory");

// ─── 4. KHỞI CHẠY KHI TRANG TẢI XONG ────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
    await Promise.all([
        loadCategories(),
        loadProducts(),
        loadInventoryValue(),
    ]);

    // REQ-04: Lắng nghe sự kiện nhập liệu vào ô tìm kiếm
    // Lọc trực tiếp trên mảng allProducts — KHÔNG gọi API
    searchInput.addEventListener("input", () => {
        const keyword = searchInput.value.trim().toLowerCase();
        const filtered = allProducts.filter(p =>
            p.Name.toLowerCase().includes(keyword)
        );
        renderTable(filtered);
        statusText.textContent = keyword
            ? `Tìm thấy ${filtered.length} sản phẩm cho "${searchInput.value.trim()}"`
            : `Hiển thị ${allProducts.length} sản phẩm`;
    });

    // Xử lý submit form (Thêm hoặc Cập nhật)
    productForm.addEventListener("submit", handleFormSubmit);
});

// ─── 5. API FUNCTIONS ─────────────────────────────────────────────────────────

/**
 * Tải danh sách DANH MỤC từ API và load vào <select>
 */
async function loadCategories() {
    try {
        const response = await fetch(`${API_BASE}/categories`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        categories = await response.json();

        // Xóa tất cả option cũ (trừ placeholder)
        categorySelect.innerHTML = `<option value="">-- Chọn danh mục --</option>`;

        // Load động danh mục vào dropdown
        categories.forEach(cat => {
            const option = document.createElement("option");
            option.value = cat.Id;
            option.textContent = cat.Name;
            categorySelect.appendChild(option);
        });
    } catch (error) {
        showToast("Không thể tải danh mục: " + error.message, "error");
    }
}

/**
 * Tải danh sách SẢN PHẨM từ API (kèm CategoryName — REQ-01)
 */
async function loadProducts() {
    try {
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="loading-row">
                    <div class="spinner"></div> Đang tải dữ liệu...
                </td>
            </tr>`;

        const response = await fetch(`${API_BASE}/products`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        allProducts = await response.json();   // Lưu vào state toàn cục
        renderTable(allProducts);
        statusText.textContent = `Hiển thị ${allProducts.length} sản phẩm`;
    } catch (error) {
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="loading-row">
                    ⚠️ Lỗi tải dữ liệu: ${error.message}
                </td>
            </tr>`;
        showToast("Lỗi tải sản phẩm: " + error.message, "error");
    }
}

/**
 * Tải TỔNG GIÁ TRỊ KHO từ API (REQ-03 — logic LINQ ở Backend)
 */
async function loadInventoryValue() {
    try {
        const response = await fetch(`${API_BASE}/products/inventory-value`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const data = await response.json();
        // Hiển thị tổng giá trị định dạng tiền Việt
        inventoryValue.textContent = formatCurrency(data.TotalValue);
    } catch (error) {
        inventoryValue.textContent = "Lỗi tải";
        showToast("Không thể tải giá trị kho: " + error.message, "error");
    }
}

// ─── 6. RENDER TABLE ──────────────────────────────────────────────────────────

/**
 * Vẽ lại bảng từ mảng sản phẩm được truyền vào
 * @param {Array} products - Danh sách sản phẩm cần hiển thị
 */
function renderTable(products) {
    if (products.length === 0) {
        productTableBody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-row">
                    😕 Không có sản phẩm nào.
                </td>
            </tr>`;
        return;
    }

    productTableBody.innerHTML = products.map((p, index) => `
        <tr id="row-${p.Id}">
            <td class="row-index">${index + 1}</td>
            <td class="product-name">${escapeHtml(p.Name)}</td>
            <td><span class="category-badge">${escapeHtml(p.CategoryName)}</span></td>
            <td class="price-cell">${formatCurrency(p.Price)}</td>
            <td>${p.Quantity.toLocaleString("vi-VN")}</td>
            <td class="total-cell">${formatCurrency(p.Price * p.Quantity)}</td>
            <td class="actions-cell">
                <button class="btn btn-edit"
                    id="btn-edit-${p.Id}"
                    onclick="openEditModal(${p.Id})">
                    ✏️ Sửa
                </button>
                <button class="btn btn-delete"
                    id="btn-delete-${p.Id}"
                    onclick="deleteProduct(${p.Id}, '${escapeHtml(p.Name)}')">
                    🗑️ Xóa
                </button>
            </td>
        </tr>
    `).join("");
}

// ─── 7. MODAL: MỞ / ĐÓNG ─────────────────────────────────────────────────────

/** Mở modal ở chế độ THÊM MỚI */
function openAddModal() {
    isEditing = false;
    modalTitle.textContent = "➕ Thêm Sản Phẩm Mới";
    productForm.reset();                // Clear form
    document.getElementById("productId").value = "";
    clearErrors();
    modalOverlay.classList.add("active");
    document.getElementById("productName").focus();
}

/** Mở modal ở chế độ CẬP NHẬT — điền sẵn dữ liệu từ allProducts */
function openEditModal(id) {
    const product = allProducts.find(p => p.Id === id);
    if (!product) return showToast("Không tìm thấy sản phẩm", "error");

    isEditing = true;
    modalTitle.textContent = "✏️ Cập Nhật Sản Phẩm";
    clearErrors();

    // Điền dữ liệu vào form
    document.getElementById("productId").value       = product.Id;
    document.getElementById("productName").value     = product.Name;
    document.getElementById("productPrice").value    = product.Price;
    document.getElementById("productQty").value      = product.Quantity;
    document.getElementById("productCategory").value = product.CategoryId;

    modalOverlay.classList.add("active");
    document.getElementById("productName").focus();
}

/** Đóng modal */
function closeModal() {
    modalOverlay.classList.remove("active");
}

// ─── 8. FORM SUBMIT — XỬ LÝ THÊM MỚI / CẬP NHẬT ─────────────────────────────

async function handleFormSubmit(event) {
    event.preventDefault();
    if (!validateForm()) return;  // Validate client-side trước

    const btnSubmit = document.getElementById("btnSubmit");
    btnSubmit.disabled = true;
    btnSubmit.textContent = "Đang lưu...";

    const payload = {
        Id:         parseInt(document.getElementById("productId").value) || 0,
        Name:       document.getElementById("productName").value.trim(),
        Price:      parseFloat(document.getElementById("productPrice").value),
        Quantity:   parseInt(document.getElementById("productQty").value),
        CategoryId: parseInt(document.getElementById("productCategory").value),
    };

    try {
        let response;

        if (!isEditing) {
            // ─── POST: Thêm mới ──────────────────────────────────────────
            response = await fetch(`${API_BASE}/products`, {
                method:  "POST",
                headers: { "Content-Type": "application/json" },
                body:    JSON.stringify(payload),
            });
        } else {
            // ─── PUT: Cập nhật ───────────────────────────────────────────
            response = await fetch(`${API_BASE}/products/${payload.Id}`, {
                method:  "PUT",
                headers: { "Content-Type": "application/json" },
                body:    JSON.stringify(payload),
            });
        }

        if (!response.ok) {
            // Đọc lỗi từ API (validation errors của Backend)
            const errData = await response.json().catch(() => ({ message: "Lỗi không xác định" }));
            throw new Error(errData.message || JSON.stringify(errData));
        }

        const savedProduct = await response.json();

        if (!isEditing) {
            // Thêm vào mảng state
            allProducts.push(savedProduct);
            showToast(`✅ Đã thêm "${savedProduct.Name}" thành công!`, "success");
        } else {
            // Cập nhật trong mảng state
            const idx = allProducts.findIndex(p => p.Id === savedProduct.Id);
            if (idx !== -1) allProducts[idx] = savedProduct;
            showToast(`✅ Đã cập nhật "${savedProduct.Name}" thành công!`, "success");
        }

        closeModal();
        // Render lại dựa trên từ khóa tìm kiếm hiện tại
        applyCurrentSearch();
        // Cập nhật lại tổng giá trị kho
        await loadInventoryValue();

        // Highlight dòng mới
        setTimeout(() => {
            const row = document.getElementById(`row-${savedProduct.Id}`);
            if (row) row.classList.add("row-highlight");
        }, 50);

    } catch (error) {
        showToast("❌ Lỗi: " + error.message, "error");
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Lưu";
    }
}

// ─── 9. XÓA SẢN PHẨM ─────────────────────────────────────────────────────────

/**
 * Xóa sản phẩm với xác nhận bằng confirm() của JS
 * @param {number} id
 * @param {string} name
 */
async function deleteProduct(id, name) {
    // Xác nhận trước khi xóa — dùng confirm() theo yêu cầu
    const confirmed = confirm(`Bạn có chắc muốn xóa sản phẩm "${name}" không?\nThao tác này không thể hoàn tác!`);
    if (!confirmed) return;

    try {
        const response = await fetch(`${API_BASE}/products/${id}`, {
            method: "DELETE",
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData.message || `HTTP ${response.status}`);
        }

        // Xóa khỏi mảng state
        allProducts = allProducts.filter(p => p.Id !== id);

        showToast(`🗑️ Đã xóa "${name}" thành công!`, "success");
        applyCurrentSearch();
        await loadInventoryValue();

    } catch (error) {
        showToast("❌ Lỗi xóa: " + error.message, "error");
    }
}

// ─── 10. VALIDATION CLIENT-SIDE ──────────────────────────────────────────────

function validateForm() {
    clearErrors();
    let isValid = true;

    const name  = document.getElementById("productName").value.trim();
    const price = parseFloat(document.getElementById("productPrice").value);
    const qty   = parseInt(document.getElementById("productQty").value);
    const catId = document.getElementById("productCategory").value;

    if (!name) {
        showFieldError("errorName", "productName", "Tên sản phẩm không được để trống");
        isValid = false;
    }

    // Quy tắc nghiệp vụ: Price > 0
    if (!document.getElementById("productPrice").value || price <= 0 || isNaN(price)) {
        showFieldError("errorPrice", "productPrice", "Đơn giá phải là số dương (> 0)");
        isValid = false;
    }

    // Quy tắc nghiệp vụ: Quantity > 0
    if (!document.getElementById("productQty").value || qty <= 0 || isNaN(qty)) {
        showFieldError("errorQty", "productQty", "Số lượng phải là số nguyên dương (> 0)");
        isValid = false;
    }

    if (!catId) {
        showFieldError("errorCategory", "productCategory", "Vui lòng chọn danh mục");
        isValid = false;
    }

    return isValid;
}

function showFieldError(errorId, inputId, message) {
    document.getElementById(errorId).textContent = message;
    document.getElementById(inputId).classList.add("error");
}

function clearErrors() {
    ["errorName", "errorPrice", "errorQty", "errorCategory"].forEach(id => {
        document.getElementById(id).textContent = "";
    });
    ["productName", "productPrice", "productQty", "productCategory"].forEach(id => {
        document.getElementById(id).classList.remove("error");
    });
}

// ─── 11. HELPER FUNCTIONS ─────────────────────────────────────────────────────

/** Áp dụng lại tìm kiếm hiện tại sau khi thay đổi dữ liệu */
function applyCurrentSearch() {
    const keyword = searchInput.value.trim().toLowerCase();
    const filtered = keyword
        ? allProducts.filter(p => p.Name.toLowerCase().includes(keyword))
        : allProducts;
    renderTable(filtered);
    statusText.textContent = `Hiển thị ${filtered.length} / ${allProducts.length} sản phẩm`;
}

/** Định dạng số thành tiền VND */
function formatCurrency(amount) {
    return new Intl.NumberFormat("vi-VN", {
        style:    "currency",
        currency: "VND",
        maximumFractionDigits: 0,
    }).format(amount);
}

/** Escape HTML để tránh XSS */
function escapeHtml(str) {
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

/**
 * Hiển thị toast notification
 * @param {string} message
 * @param {"success"|"error"} type
 */
function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    // Tự động xóa toast sau 3 giây
    setTimeout(() => {
        toast.remove();
    }, 3000);
}
