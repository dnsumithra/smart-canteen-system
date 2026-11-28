// ============================================================
// Admin Dashboard Logic (admin.html)
// Uses Supabase Authentication + Row Level Security (RLS)
// and Supabase Realtime to display student orders automatically.
// ============================================================

let allOrders = [];
let selectedStatusFilter = "All";
let ordersRealtimeChannel = null;

// ============================================================
// 1. Admin Authentication (Supabase Auth)
// ============================================================
document.getElementById("admin-login-form").addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;
  const errorBox = document.getElementById("admin-login-error");
  const loginBtn = document.getElementById("admin-login-btn");

  errorBox.style.display = "none";
  loginBtn.disabled = true;
  loginBtn.textContent = "Signing in...";

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: password
    });

    if (error) {
      throw error;
    }

    await verifyAdminAndOpenDashboard(data.user);
  } catch (err) {
    errorBox.textContent = err.message || "Invalid email or password.";
    errorBox.style.display = "block";
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "Login to Admin Dashboard";
  }
});

async function verifyAdminAndOpenDashboard(user) {
  const errorBox = document.getElementById("admin-login-error");

  // Verify this signed-in user exists in the `admins` permission table
  const { data: adminRecord, error: adminErr } = await supabaseClient
    .from("admins")
    .select("email")
    .eq("email", user.email)
    .maybeSingle();

  if (adminErr) {
    errorBox.textContent =
      "Database permission setup needed: " +
      adminErr.message +
      ". Please run supabase-setup.sql in Supabase SQL Editor.";
    errorBox.style.display = "block";
    await supabaseClient.auth.signOut();
    return;
  }

  if (!adminRecord) {
    errorBox.textContent = `Account "${user.email}" is not listed in the admins table. Add this email to public.admins in Supabase.`;
    errorBox.style.display = "block";
    await supabaseClient.auth.signOut();
    return;
  }

  // Show Admin Dashboard
  document.getElementById("admin-login-section").style.display = "none";
  document.getElementById("admin-dashboard-section").style.display = "block";
  document.getElementById("admin-logout-btn").style.display = "inline-block";
  document.getElementById("admin-user-email").textContent = user.email;

  await loadAllOrders();
  await loadAdminMenu();
  subscribeToRealtimeOrders();
}

async function logoutAdmin() {
  if (ordersRealtimeChannel) {
    supabaseClient.removeChannel(ordersRealtimeChannel);
    ordersRealtimeChannel = null;
  }
  await supabaseClient.auth.signOut();
  document.getElementById("admin-dashboard-section").style.display = "none";
  document.getElementById("admin-login-section").style.display = "block";
  document.getElementById("admin-logout-btn").style.display = "none";
}

// ============================================================
// 2. Load Orders & Subscribe to Supabase Realtime
// ============================================================
async function loadAllOrders() {
  const adminError = document.getElementById("admin-error");
  adminError.style.display = "none";

  const { data, error } = await supabaseClient
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    adminError.textContent = "Failed to load orders: " + error.message;
    adminError.style.display = "block";
    return;
  }

  allOrders = data || [];
  updateStats();
  renderOrdersTable();
}

function subscribeToRealtimeOrders() {
  const statusBadge = document.getElementById("realtime-status");

  if (ordersRealtimeChannel) {
    supabaseClient.removeChannel(ordersRealtimeChannel);
  }

  // Listen to INSERT, UPDATE, and DELETE on `public.orders`
  ordersRealtimeChannel = supabaseClient
    .channel("admin-orders-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      (payload) => {
        if (payload.eventType === "INSERT") {
          // Put newest order at the top immediately
          allOrders.unshift(payload.new);
        } else if (payload.eventType === "UPDATE") {
          allOrders = allOrders.map((o) => (o.id === payload.new.id ? payload.new : o));
        } else if (payload.eventType === "DELETE") {
          allOrders = allOrders.filter((o) => o.id !== payload.old.id);
        }
        updateStats();
        renderOrdersTable();
      }
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        statusBadge.innerHTML = '<span class="live-dot"></span> Realtime Connected';
      } else {
        statusBadge.innerHTML = `<span class="live-dot" style="background:#e67e22;"></span> ${escapeHtml(status)}`;
      }
    });
}

// ============================================================
// 3. Summary Counters, Filter & Status Update
// ============================================================
function updateStats() {
  document.getElementById("stat-total").textContent = allOrders.length;
  document.getElementById("stat-pending").textContent = allOrders.filter((o) => o.status === "Pending").length;
  document.getElementById("stat-preparing").textContent = allOrders.filter((o) => o.status === "Preparing").length;
  document.getElementById("stat-ready").textContent = allOrders.filter((o) => o.status === "Ready for Pickup").length;
  document.getElementById("stat-completed").textContent = allOrders.filter((o) => o.status === "Completed").length;
}

function filterAdminOrders(status, clickedBtn) {
  selectedStatusFilter = status;
  document.querySelectorAll("#admin-dashboard-section .tab-btn").forEach((btn) => {
    btn.classList.remove("active");
  });
  clickedBtn.classList.add("active");
  renderOrdersTable();
}

function renderOrdersTable() {
  const tbody = document.getElementById("admin-orders-tbody");
  const filtered =
    selectedStatusFilter === "All"
      ? allOrders
      : allOrders.filter((o) => o.status === selectedStatusFilter);

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; color: var(--text-muted);">
          No orders found for "${escapeHtml(selectedStatusFilter)}".
        </td>
      </tr>
    `;
    return;
  }

  const statuses = ["Pending", "Preparing", "Ready for Pickup", "Completed"];

  tbody.innerHTML = filtered
    .map((order) => {
      const optionsHtml = statuses
        .map(
          (st) =>
            `<option value="${st}" ${order.status === st ? "selected" : ""}>${st}</option>`
        )
        .join("");

      return `
        <tr>
          <td><strong>${escapeHtml(order.token)}</strong></td>
          <td>${escapeHtml(order.student_name)}</td>
          <td>${escapeHtml(order.register_number)}</td>
          <td>${escapeHtml(order.food_name)}</td>
          <td>${Number(order.quantity)}</td>
          <td>₹${Number(order.total_amount)}</td>
          <td>${escapeHtml(order.pickup_time)}</td>
          <td>
            <span class="status-pill ${getStatusBadgeClass(order.status)}">
              ${escapeHtml(order.status)}
            </span>
          </td>
          <td>
            <select
              onchange="updateOrderStatus(${order.id}, this.value)"
              style="padding: 6px 8px; border-radius: 6px; border: 1px solid #cfc5b0;"
            >
              ${optionsHtml}
            </select>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function updateOrderStatus(orderId, newStatus) {
  const adminError = document.getElementById("admin-error");
  adminError.style.display = "none";

  const { error } = await supabaseClient
    .from("orders")
    .update({ status: newStatus })
    .eq("id", orderId);

  if (error) {
    adminError.textContent = "Failed to update status: " + error.message;
    adminError.style.display = "block";
    loadAllOrders();
    return;
  }

  // Update local list immediately for smooth UX
  allOrders = allOrders.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o));
  updateStats();
  renderOrdersTable();
}

// ============================================================
// 4. Food Availability Manager
// ============================================================
async function loadAdminMenu() {
  const tbody = document.getElementById("admin-menu-tbody");
  const { data, error } = await supabaseClient
    .from("menu_items")
    .select("*")
    .order("id", { ascending: true });

  if (error || !data) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="color: var(--text-muted);">
          Run supabase-setup.sql to enable live food availability controls.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = data
    .map((item) => {
      const available = item.is_available !== false;
      return `
        <tr>
          <td><strong>${escapeHtml(item.name)}</strong></td>
          <td>${escapeHtml(item.category)}</td>
          <td>₹${Number(item.price)}</td>
          <td>
            <span class="status-pill ${available ? "status-available" : "status-unavailable"}">
              ${available ? "Available" : "Unavailable"}
            </span>
          </td>
          <td>
            <button
              class="btn btn-sm ${available ? "btn-danger" : "btn-green"}"
              onclick="toggleFoodAvailability(${item.id}, ${!available})"
            >
              ${available ? "Mark Unavailable" : "Mark Available"}
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function toggleFoodAvailability(itemId, makeAvailable) {
  const adminError = document.getElementById("admin-error");
  adminError.style.display = "none";

  const { error } = await supabaseClient
    .from("menu_items")
    .update({ is_available: makeAvailable })
    .eq("id", itemId);

  if (error) {
    adminError.textContent = "Failed to update food availability: " + error.message;
    adminError.style.display = "block";
    return;
  }

  loadAdminMenu();
}

// Restore admin session automatically on page refresh
window.addEventListener("DOMContentLoaded", async () => {
  const { data } = await supabaseClient.auth.getSession();
  if (data && data.session && data.session.user) {
    verifyAdminAndOpenDashboard(data.session.user);
  }
});
