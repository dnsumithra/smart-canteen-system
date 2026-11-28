// ============================================================
// Student Portal Logic (index.html)
// Handles: Navigation, Student Login Validation, Food Menu,
// Cart Management, Order Placement, and Live Token Tracking.
// ============================================================

// App state kept in memory (orders & availability are stored in Supabase)
let currentStudent = loadSessionStudent();
let menuItems = [];
let selectedCategory = "All";
let cardQuantities = {}; // Tracks selected quantity per food card before adding to cart
let cart = loadSessionCart();
let trackedOrderChannel = null;
let menuRealtimeChannel = null;

// Temporary session helpers (only for active browser tab, NOT used as a database)
function loadSessionStudent() {
  try {
    const saved = sessionStorage.getItem("sc_current_student");
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function saveSessionStudent(student) {
  currentStudent = student;
  sessionStorage.setItem("sc_current_student", JSON.stringify(student));
}

function loadSessionCart() {
  try {
    const saved = sessionStorage.getItem("sc_current_cart");
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveSessionCart() {
  sessionStorage.setItem("sc_current_cart", JSON.stringify(cart));
  updateCartBadge();
}

// ============================================================
// 1. Page / Section Navigation
// ============================================================
function showSection(sectionId) {
  document.querySelectorAll(".section").forEach((sec) => {
    sec.classList.remove("active");
  });
  document.getElementById(sectionId).classList.add("active");

  document.querySelectorAll(".nav-btn[data-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === sectionId);
  });

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function handleStartOrdering() {
  if (currentStudent) {
    openMenuSection();
  } else {
    showSection("login-section");
  }
}

function openMenuSection() {
  if (!currentStudent) {
    showSection("login-section");
    return;
  }
  updateStudentHeaders();
  showSection("menu-section");
  refreshMenu();
}

function openCartSection() {
  if (!currentStudent) {
    showSection("login-section");
    return;
  }
  updateStudentHeaders();
  renderCart();
  showSection("cart-section");
}

function updateStudentHeaders() {
  if (!currentStudent) return;
  document.getElementById("display-student-name").textContent = currentStudent.name;
  document.getElementById("display-register-number").textContent = currentStudent.registerNumber;
  document.getElementById("cart-student-name").textContent = currentStudent.name;
  document.getElementById("cart-register-number").textContent = currentStudent.registerNumber;
  document.getElementById("summary-student-name").textContent = currentStudent.name;
  document.getElementById("summary-register-number").textContent = currentStudent.registerNumber;
}

// ============================================================
// 2. Student Login & Input Validation
// ============================================================
document.getElementById("student-login-form").addEventListener("submit", function (event) {
  event.preventDefault();

  const nameInput = document.getElementById("student-name").value.trim();
  const regInput = document.getElementById("register-number").value.trim().toUpperCase();
  const errorBox = document.getElementById("login-error");

  // Simple validation rules for first-year college students
  if (nameInput.length < 2 || !/^[A-Za-z.\s]+$/.test(nameInput)) {
    errorBox.textContent = "Please enter a valid student name (letters and spaces only, min 2 characters).";
    errorBox.style.display = "block";
    return;
  }

  if (regInput.length < 4 || !/^[A-Z0-9-]+$/.test(regInput)) {
    errorBox.textContent = "Please enter a valid college register number (e.g., 24CS105, letters/numbers only).";
    errorBox.style.display = "block";
    return;
  }

  errorBox.style.display = "none";
  saveSessionStudent({ name: nameInput, registerNumber: regInput });
  openMenuSection();
});

// ============================================================
// 3. Food Menu (Snacks, Food, Lunch) & Availability
// ============================================================
async function refreshMenu() {
  menuItems = await fetchLiveMenuItems();
  renderMenu();
  // Also refresh cart view in case an item became unavailable
  if (document.getElementById("cart-section").classList.contains("active")) {
    renderCart();
  }
}

function filterCategory(category, clickedButton) {
  selectedCategory = category;
  document.querySelectorAll("#menu-section .tab-btn").forEach((btn) => {
    btn.classList.remove("active");
  });
  clickedButton.classList.add("active");
  renderMenu();
}

function changeCardQty(itemId, change) {
  const current = cardQuantities[itemId] || 1;
  const next = Math.max(1, Math.min(10, current + change));
  cardQuantities[itemId] = next;
  const qtySpan = document.getElementById(`card-qty-${itemId}`);
  if (qtySpan) qtySpan.textContent = next;
}

function renderMenu() {
  const grid = document.getElementById("menu-grid");
  const filtered =
    selectedCategory === "All"
      ? menuItems
      : menuItems.filter((item) => item.category === selectedCategory);

  if (filtered.length === 0) {
    grid.innerHTML = "<p>No food items found in this category.</p>";
    return;
  }

  grid.innerHTML = filtered
    .map((item) => {
      const qty = cardQuantities[item.id] || 1;
      const available = item.is_available !== false;
      const statusClass = available ? "status-available" : "status-unavailable";
      const statusText = available ? "Available" : "Unavailable";

      return `
        <article class="food-card ${available ? "" : "unavailable"}">
          <img class="food-img" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
          <div class="food-body">
            <div class="food-top">
              <div class="food-name">${escapeHtml(item.name)}</div>
              <div class="food-price">₹${Number(item.price)}</div>
            </div>
            <div class="food-meta">
              <span class="category-tag">${escapeHtml(item.category)}</span>
              <span class="status-pill ${statusClass}">${statusText}</span>
            </div>
            <div class="qty-row">
              <div class="qty-control">
                <button type="button" onclick="changeCardQty(${item.id}, -1)" ${available ? "" : "disabled"}>-</button>
                <span id="card-qty-${item.id}">${qty}</span>
                <button type="button" onclick="changeCardQty(${item.id}, 1)" ${available ? "" : "disabled"}>+</button>
              </div>
              <button
                type="button"
                class="btn ${available ? "btn-primary" : ""} btn-sm"
                onclick="addToCart(${item.id})"
                ${available ? "" : "disabled"}
              >
                ${available ? "Add to Cart" : "Out of Stock"}
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function addToCart(itemId) {
  const item = menuItems.find((m) => m.id === itemId);
  if (!item || item.is_available === false) return;

  const qtyToAdd = cardQuantities[itemId] || 1;
  const existing = cart.find((c) => c.id === item.id);

  if (existing) {
    existing.quantity += qtyToAdd;
  } else {
    cart.push({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      quantity: qtyToAdd
    });
  }

  // Reset card quantity back to 1 after adding
  cardQuantities[itemId] = 1;
  const qtySpan = document.getElementById(`card-qty-${itemId}`);
  if (qtySpan) qtySpan.textContent = "1";

  saveSessionCart();

  const feedback = document.getElementById("menu-feedback");
  feedback.textContent = `Added ${qtyToAdd} x ${item.name} to your cart!`;
  feedback.style.display = "block";
  setTimeout(() => {
    feedback.style.display = "none";
  }, 2200);
}

// ============================================================
// 4. Cart Management (Increase, Decrease, Availability, Remove)
// ============================================================
function updateCartBadge() {
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById("nav-cart-count").textContent = totalQty;
}

function updateCartQuantity(itemId, change) {
  const target = cart.find((item) => item.id === itemId);
  if (!target) return;

  target.quantity += change;
  if (target.quantity <= 0) {
    cart = cart.filter((item) => item.id !== itemId);
  }

  saveSessionCart();
  renderCart();
}

function removeFromCart(itemId) {
  cart = cart.filter((item) => item.id !== itemId);
  saveSessionCart();
  renderCart();
}

function renderCart() {
  const container = document.getElementById("cart-items-container");
  const cartError = document.getElementById("cart-error");
  cartError.style.display = "none";

  if (cart.length === 0) {
    container.innerHTML = "<p style='color: var(--text-muted);'>Your cart is empty. Add food from the menu!</p>";
    document.getElementById("cart-total-amount").textContent = "₹0";
    document.getElementById("summary-item-count").textContent = "0";
    document.getElementById("summary-total").textContent = "₹0";
    document.getElementById("place-order-btn").disabled = true;
    return;
  }

  let totalAmount = 0;
  let totalQty = 0;
  let hasUnavailable = false;

  container.innerHTML = cart
    .map((cartItem) => {
      const liveItem = menuItems.find((m) => m.id === cartItem.id);
      const isAvailable = liveItem ? liveItem.is_available !== false : true;
      if (!isAvailable) hasUnavailable = true;

      const subtotal = cartItem.price * cartItem.quantity;
      totalAmount += subtotal;
      totalQty += cartItem.quantity;

      return `
        <div class="cart-item">
          <div>
            <strong>${escapeHtml(cartItem.name)}</strong>
            <div style="font-size: 0.88rem; color: var(--text-muted);">
              ₹${cartItem.price} each &bull; Subtotal: <strong>₹${subtotal}</strong>
            </div>
            <span class="status-pill ${isAvailable ? "status-available" : "status-unavailable"}">
              ${isAvailable ? "Available" : "Unavailable — please remove"}
            </span>
          </div>

          <div style="display: flex; align-items: center; gap: 10px;">
            <div class="qty-control">
              <button type="button" onclick="updateCartQuantity(${cartItem.id}, -1)">-</button>
              <span>${cartItem.quantity}</span>
              <button type="button" onclick="updateCartQuantity(${cartItem.id}, 1)" ${isAvailable ? "" : "disabled"}>+</button>
            </div>
            <button type="button" class="btn btn-danger btn-sm" onclick="removeFromCart(${cartItem.id})">
              Remove
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  document.getElementById("cart-total-amount").textContent = `₹${totalAmount}`;
  document.getElementById("summary-item-count").textContent = totalQty;
  document.getElementById("summary-total").textContent = `₹${totalAmount}`;

  if (hasUnavailable) {
    cartError.textContent = "Some items in your cart are currently unavailable. Please remove them before placing your order.";
    cartError.style.display = "block";
    document.getElementById("place-order-btn").disabled = true;
  } else {
    document.getElementById("place-order-btn").disabled = false;
  }
}

// ============================================================
// 5. Place Order & Save to Supabase
// ============================================================
function generateOrderToken() {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `SC-${randomDigits}`;
}

async function placeOrder() {
  const cartError = document.getElementById("cart-error");
  const pickupTime = document.getElementById("pickup-time").value;
  const orderBtn = document.getElementById("place-order-btn");

  cartError.style.display = "none";

  if (!currentStudent) {
    showSection("login-section");
    return;
  }

  if (cart.length === 0) {
    cartError.textContent = "Your cart is empty.";
    cartError.style.display = "block";
    return;
  }

  if (!pickupTime) {
    cartError.textContent = "Please select a pickup time window (12:00 to 12:50).";
    cartError.style.display = "block";
    return;
  }

  orderBtn.disabled = true;
  orderBtn.textContent = "Saving Order...";

  try {
    // Re-check latest food availability from Supabase before saving order
    menuItems = await fetchLiveMenuItems();
    const unavailableItem = cart.find((c) => {
      const live = menuItems.find((m) => m.id === c.id);
      return live && live.is_available === false;
    });

    if (unavailableItem) {
      renderCart();
      cartError.textContent = `"${unavailableItem.name}" just became unavailable. Please remove it from your cart.`;
      cartError.style.display = "block";
      return;
    }

    // Prepare order fields for Supabase `orders` table
    const foodSummary = cart.map((item) => `${item.name} (x${item.quantity})`).join(", ");
    const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const token = generateOrderToken();

    const newOrder = {
      student_name: currentStudent.name,
      register_number: currentStudent.registerNumber,
      food_name: foodSummary,
      quantity: totalQuantity,
      total_amount: totalAmount,
      token: token,
      pickup_time: pickupTime,
      status: "Pending"
    };

    // Save order in shared Supabase database
    const { data, error } = await supabaseClient
      .from("orders")
      .insert([newOrder])
      .select()
      .single();

    if (error) {
      throw error;
    }

    // Clear cart after successful save in Supabase
    cart = [];
    saveSessionCart();
    document.getElementById("pickup-time").value = "";

    // Show confirmation & subscribe to live status updates
    displayTrackedOrder(data || newOrder);
    subscribeToOrderToken(token);
    showSection("order-status-section");
  } catch (err) {
    console.error("Order failed:", err);
    cartError.textContent =
      "Could not save order to Supabase: " +
      (err.message || "Please check that supabase-setup.sql has been run in your Supabase project.");
    cartError.style.display = "block";
  } finally {
    orderBtn.disabled = false;
    orderBtn.textContent = "Confirm & Place Order";
  }
}

// ============================================================
// 6. Live Order Token Tracking (Supabase Realtime)
// ============================================================
function displayTrackedOrder(order) {
  document.getElementById("track-error").style.display = "none";
  document.getElementById("order-confirmation-card").style.display = "block";
  document.getElementById("track-token-input").value = order.token || "";

  document.getElementById("confirm-token").textContent = order.token;
  document.getElementById("confirm-name").textContent = order.student_name;
  document.getElementById("confirm-reg").textContent = order.register_number;
  document.getElementById("confirm-food").textContent = order.food_name;
  document.getElementById("confirm-qty").textContent = order.quantity;
  document.getElementById("confirm-total").textContent = `₹${order.total_amount}`;
  document.getElementById("confirm-pickup").textContent = order.pickup_time;

  const statusBadge = document.getElementById("confirm-status");
  statusBadge.textContent = order.status;
  statusBadge.className = `status-pill ${getStatusBadgeClass(order.status)}`;
}

async function lookupOrderByToken() {
  const token = document.getElementById("track-token-input").value.trim().toUpperCase();
  const trackError = document.getElementById("track-error");

  if (!token) {
    trackError.textContent = "Please enter your order token (for example: SC-4821).";
    trackError.style.display = "block";
    return;
  }

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .eq("token", token)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    trackError.textContent = "Database error: " + error.message;
    trackError.style.display = "block";
    return;
  }

  if (!data || data.length === 0) {
    trackError.textContent = `No order found with token "${token}".`;
    trackError.style.display = "block";
    document.getElementById("order-confirmation-card").style.display = "none";
    return;
  }

  displayTrackedOrder(data[0]);
  subscribeToOrderToken(token);
}

function subscribeToOrderToken(token) {
  if (trackedOrderChannel) {
    supabaseClient.removeChannel(trackedOrderChannel);
  }

  trackedOrderChannel = supabaseClient
    .channel(`track-order-${token}`)
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "orders", filter: `token=eq.${token}` },
      (payload) => {
        if (payload.new) {
          displayTrackedOrder(payload.new);
        }
      }
    )
    .subscribe();
}

function subscribeToMenuAvailability() {
  if (menuRealtimeChannel) {
    supabaseClient.removeChannel(menuRealtimeChannel);
  }

  menuRealtimeChannel = supabaseClient
    .channel("student-menu-updates")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "menu_items" },
      () => {
        refreshMenu();
      }
    )
    .subscribe();
}

// Initialize page on load
window.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  if (currentStudent) {
    document.getElementById("student-name").value = currentStudent.name;
    document.getElementById("register-number").value = currentStudent.registerNumber;
    updateStudentHeaders();
  }
  subscribeToMenuAvailability();
});
